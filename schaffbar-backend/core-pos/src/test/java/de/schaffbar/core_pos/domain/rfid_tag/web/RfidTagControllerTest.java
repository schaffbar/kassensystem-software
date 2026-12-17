package de.schaffbar.core_pos.domain.rfid_tag.web;

import static de.schaffbar.core_pos.builder.ViewBuilder.rfidTagView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import jakarta.validation.Validation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.format.support.DefaultFormattingConversionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import de.schaffbar.core_pos.builder.RandomValues;
import de.schaffbar.core_pos.domain.rfid_tag.RfidTagViews.RfidTagView;
import de.schaffbar.core_pos.read_facade.RfidTagReadFacade;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.exception.RfidTagAlreadyRegisteredException;
import de.schaffbar.core_pos.shared.exception.RfidTagAssignedToCustomerException;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.RfidTagId;
import de.schaffbar.core_pos.shared.util.StringToRfidTagIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.RfidTagCreate;
import de.schaffbar.core_pos.use_case.RfidTagDelete;

@ExtendWith(MockitoExtension.class)
class RfidTagControllerTest {

    @Mock
    private RfidTagReadFacade rfidTagReadFacade;

    @Mock
    private RfidTagCreate rfidTagCreate;

    @Mock
    private RfidTagDelete rfidTagDelete;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToRfidTagIdConverter());

        RfidTagController controller = new RfidTagController(this.rfidTagReadFacade, this.rfidTagCreate, this.rfidTagDelete);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getRfidTags

    @Test
    void getRfidTags_returnsAll() {
        // given
        RfidTagView rfidTag = rfidTagView().build();
        givenTags(rfidTag);

        // when
        MvcTestResult result = getRfidTags();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(rfidTag.id().getValue());
        assertThat(result).bodyJson().extractingPath("$[0].active").isEqualTo(rfidTag.active());
    }

    // ------------------------------------------------------------------------
    // getRfidTag

    @Test
    void getRfidTag_returnsTheTag() {
        // given
        RfidTagView rfidTag = givenTag();

        // when
        MvcTestResult result = getRfidTag(rfidTag.id());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(rfidTag.id().getValue());
        assertThat(result).bodyJson().extractingPath("$.active").isEqualTo(rfidTag.active());
    }

    @Test
    void getRfidTag_unknownId_is404() {
        // given
        RfidTagId unknown = givenUnknownTag();

        // when
        MvcTestResult result = getRfidTag(unknown);

        // then
        expectRfidTagNotFound(result);
    }

    // ------------------------------------------------------------------------
    // createRfidTag

    @Test
    void createRfidTag_returns201WithTheLocation() {
        // given
        RfidTagId rfidTagId = givenCreatedTag();

        // when
        MvcTestResult result = createRfidTag(rfidTagId);

        // then
        assertThat(result).hasStatus(HttpStatus.CREATED);
        assertThat(result).hasHeader("Location", "/api/v1/rfid-tags/" + rfidTagId.getValue());
    }

    @Test
    void createRfidTag_withoutId_is400() {
        // when
        MvcTestResult result = createRfidTag("{}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    @Test
    void createRfidTag_registeredTag_is409WithTheCode() {
        // given
        RfidTagId rfidTagId = RandomValues.rfidTagId();
        givenCreateRejectedWith(rfidTagId, new RfidTagAlreadyRegisteredException(rfidTagId));

        // when
        MvcTestResult result = createRfidTag(rfidTagId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RfidTagAlreadyRegisteredException.CODE);
    }

    // ------------------------------------------------------------------------
    // deleteRfidTag

    @Test
    void deleteRfidTag_is204() {
        // given
        RfidTagId rfidTagId = RandomValues.rfidTagId();

        // when
        MvcTestResult result = deleteRfidTag(rfidTagId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectDeleted(rfidTagId);
    }

    @Test
    void deleteRfidTag_assignedTag_is409WithTheCode() {
        // given
        RfidTagId rfidTagId = RandomValues.rfidTagId();
        givenDeleteRejectedWith(rfidTagId, new RfidTagAssignedToCustomerException(rfidTagId, CustomerId.random()));

        // when
        MvcTestResult result = deleteRfidTag(rfidTagId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RfidTagAssignedToCustomerException.CODE);
    }

    @Test
    void deleteRfidTag_unknownId_is404() {
        // given
        RfidTagId unknown = RandomValues.rfidTagId();
        givenDeleteRejectedWith(unknown, ResourceNotFoundException.rfidTag(unknown));

        // when
        MvcTestResult result = deleteRfidTag(unknown);

        // then
        expectRfidTagNotFound(result);
    }

    // ------------------------------------------------------------------------
    // given

    private void givenTags(RfidTagView... rfidTags) {
        when(this.rfidTagReadFacade.getRfidTags()).thenReturn(List.of(rfidTags));
    }

    private RfidTagView givenTag() {
        RfidTagView rfidTag = rfidTagView().build();
        when(this.rfidTagReadFacade.getRfidTag(rfidTag.id())).thenReturn(Optional.of(rfidTag));

        return rfidTag;
    }

    private RfidTagId givenUnknownTag() {
        RfidTagId unknown = RandomValues.rfidTagId();
        when(this.rfidTagReadFacade.getRfidTag(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private RfidTagId givenCreatedTag() {
        RfidTagId rfidTagId = RandomValues.rfidTagId();
        when(this.rfidTagCreate.process(rfidTagId)).thenReturn(rfidTagId);

        return rfidTagId;
    }

    private void givenCreateRejectedWith(RfidTagId rfidTagId, RuntimeException rejection) {
        when(this.rfidTagCreate.process(rfidTagId)).thenThrow(rejection);
    }

    private void givenDeleteRejectedWith(RfidTagId rfidTagId, RuntimeException rejection) {
        doThrow(rejection).when(this.rfidTagDelete).process(rfidTagId);
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getRfidTags() {
        return this.mvc.get().uri("/api/v1/rfid-tags").exchange();
    }

    private MvcTestResult getRfidTag(RfidTagId rfidTagId) {
        return this.mvc.get().uri("/api/v1/rfid-tags/{rfidTagId}", rfidTagId.getValue()).exchange();
    }

    private MvcTestResult createRfidTag(RfidTagId rfidTagId) {
        return createRfidTag("{\"rfidTagId\":\"" + rfidTagId.getValue() + "\"}");
    }

    private MvcTestResult createRfidTag(String body) {
        return this.mvc.post().uri("/api/v1/rfid-tags") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult deleteRfidTag(RfidTagId rfidTagId) {
        return this.mvc.delete().uri("/api/v1/rfid-tags/{rfidTagId}", rfidTagId.getValue()).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectRfidTagNotFound(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(Resource.RFID_TAG.name());
    }

    private void expectNothingCreated() {
        verify(this.rfidTagCreate, never()).process(any());
    }

    private void expectDeleted(RfidTagId rfidTagId) {
        verify(this.rfidTagDelete).process(rfidTagId);
    }

}
