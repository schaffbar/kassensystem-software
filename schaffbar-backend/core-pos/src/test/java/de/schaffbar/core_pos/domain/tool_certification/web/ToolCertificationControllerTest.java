package de.schaffbar.core_pos.domain.tool_certification.web;

import static de.schaffbar.core_pos.builder.CommandBuilder.createToolCertificationsCommand;
import static de.schaffbar.core_pos.builder.ViewBuilder.toolCertificationView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Named.named;
import static org.junit.jupiter.params.provider.Arguments.arguments;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import jakarta.validation.Validation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.format.support.DefaultFormattingConversionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import de.schaffbar.core_pos.domain.tool_certification.ToolCertificationCommands.CreateToolCertificationsCommand;
import de.schaffbar.core_pos.domain.tool_certification.ToolCertificationStatus;
import de.schaffbar.core_pos.domain.tool_certification.ToolCertificationViews.ToolCertificationView;
import de.schaffbar.core_pos.read_facade.ToolCertificationReadFacade;
import de.schaffbar.core_pos.shared.exception.CertificationAlreadyExistsException;
import de.schaffbar.core_pos.shared.exception.CertificationPermanentlyRevokedException;
import de.schaffbar.core_pos.shared.exception.CustomerIsInstructorException;
import de.schaffbar.core_pos.shared.exception.CustomerNotInstructorException;
import de.schaffbar.core_pos.shared.exception.InvalidCertificationStateTransitionException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.ToolCertificationId;
import de.schaffbar.core_pos.shared.id.ToolId;
import de.schaffbar.core_pos.shared.time.WorkshopTime;
import de.schaffbar.core_pos.shared.util.StringToCustomerIdConverter;
import de.schaffbar.core_pos.shared.util.StringToToolCertificationIdConverter;
import de.schaffbar.core_pos.shared.util.StringToToolIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.ToolCertificationCreate;
import de.schaffbar.core_pos.use_case.ToolCertificationDelete;
import de.schaffbar.core_pos.use_case.ToolCertificationPause;
import de.schaffbar.core_pos.use_case.ToolCertificationReactivate;
import de.schaffbar.core_pos.use_case.ToolCertificationRevoke;

@ExtendWith(MockitoExtension.class)
class ToolCertificationControllerTest {

    @Mock
    private ToolCertificationReadFacade toolCertificationReadFacade;

    @Mock
    private ToolCertificationCreate toolCertificationCreate;

    @Mock
    private ToolCertificationPause toolCertificationPause;

    @Mock
    private ToolCertificationReactivate toolCertificationReactivate;

    @Mock
    private ToolCertificationRevoke toolCertificationRevoke;

    @Mock
    private ToolCertificationDelete toolCertificationDelete;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToToolCertificationIdConverter());
        conversionService.addConverter(new StringToCustomerIdConverter());
        conversionService.addConverter(new StringToToolIdConverter());

        ToolCertificationController controller = new ToolCertificationController(this.toolCertificationReadFacade, this.toolCertificationCreate,
                this.toolCertificationPause, this.toolCertificationReactivate, this.toolCertificationRevoke, this.toolCertificationDelete);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getToolCertifications

    @Test
    void getToolCertifications_ofACustomer_returnsTheirCertifications() {
        // given
        ToolCertificationView certification = givenCertificationsOfTheCustomer();

        // when
        MvcTestResult result = getToolCertifications(certification.customerId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(certification.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].customerId").isEqualTo(certification.customerId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].toolId").isEqualTo(certification.toolId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].status").isEqualTo(certification.status().name());
        assertThat(result).bodyJson().extractingPath("$[0].certifiedAt").isEqualTo(certification.certifiedAt().toString());
        assertThat(result).bodyJson().extractingPath("$[0].certifiedBy").isEqualTo(certification.certifiedBy().getValue().toString());
    }

    @Test
    void getToolCertifications_ofATool_returnsItsCertifications() {
        // given
        ToolCertificationView certification = givenCertificationsOfTheTool();

        // when
        MvcTestResult result = getToolCertifications(certification.toolId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(certification.id().getValue().toString());
    }

    @Test
    void getToolCertifications_ofACustomerWithoutCertifications_returnsAnEmptyList() {
        // given
        CustomerId customerId = givenNoCertificationsOf(CustomerId.random());

        // when
        MvcTestResult result = getToolCertifications(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(0);
    }

    @Test
    void getToolCertifications_withBothFilters_filtersByTheCustomer() {
        // given
        ToolCertificationView certification = givenCertificationsOfTheCustomer();

        // when
        MvcTestResult result = getToolCertifications(certification.customerId(), ToolId.random());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(certification.id().getValue().toString());
    }

    @Test
    void getToolCertifications_withoutFilter_is400() {
        // when
        MvcTestResult result = getToolCertifications();

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().extractingPath("$.status").isEqualTo(400);
        expectNothingRead();
    }

    // ------------------------------------------------------------------------
    // getToolCertification

    @Test
    void getToolCertification_returnsTheCertification() {
        // given
        ToolCertificationView certification = givenCertification();

        // when
        MvcTestResult result = getToolCertification(certification.id());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(certification.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.customerId").isEqualTo(certification.customerId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.toolId").isEqualTo(certification.toolId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.status").isEqualTo(certification.status().name());
        assertThat(result).bodyJson().extractingPath("$.certifiedAt").isEqualTo(certification.certifiedAt().toString());
        assertThat(result).bodyJson().extractingPath("$.certifiedBy").isEqualTo(certification.certifiedBy().getValue().toString());
    }

    @Test
    void getToolCertification_unknownId_is404() {
        // given
        ToolCertificationId unknown = givenUnknownCertification();

        // when
        MvcTestResult result = getToolCertification(unknown);

        // then
        expectNotFound(result, Resource.TOOL_CERTIFICATION);
    }

    // ------------------------------------------------------------------------
    // createToolCertifications

    @Test
    void createToolCertifications_passesTheIdsAndTheDayAndIs204() {
        // given
        CreateToolCertificationsCommand command = createToolCertificationsCommand() //
                .customerIds(List.of(CustomerId.random(), CustomerId.random())) //
                .certifiedOn(WorkshopTime.today().minusDays(7)) //
                .build();

        // when
        MvcTestResult result = createToolCertifications(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectCreated(command);
    }

    @Test
    void createToolCertifications_withoutCustomers_is400() {
        // given
        CreateToolCertificationsCommand command = createToolCertificationsCommand().customerIds(List.of()).build();

        // when
        MvcTestResult result = createToolCertifications(command);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    @Test
    void createToolCertifications_withoutInstructor_is400() {
        // given
        CreateToolCertificationsCommand command = createToolCertificationsCommand().certifiedBy(null).build();

        // when
        MvcTestResult result = createToolCertifications(command);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    @ParameterizedTest
    @MethodSource("invalidCertificationDays")
    void createToolCertifications_withAnInvalidDay_is400(String certifiedOn) {
        // when
        MvcTestResult result = createToolCertifications("""
                { "customerIds": ["%s"], "toolId": "%s", "certifiedBy": "%s"%s }
                """.formatted(CustomerId.random().getValue(), ToolId.random().getValue(), CustomerId.random().getValue(), certifiedOn));

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    @ParameterizedTest
    @MethodSource("rejectionsOfTheBatch")
    void createToolCertifications_rejectedByARule_is409WithTheCode(RuntimeException rejection, String code) {
        // given
        CreateToolCertificationsCommand command = createToolCertificationsCommand().build();
        givenCreateRejectedWith(command, rejection);

        // when
        MvcTestResult result = createToolCertifications(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(code);
    }

    @Test
    void createToolCertifications_ofAnUnknownCustomer_is404() {
        // given
        CustomerId unknown = CustomerId.random();
        CreateToolCertificationsCommand command = createToolCertificationsCommand().customerIds(List.of(unknown)).build();
        givenCreateRejectedWith(command, ResourceNotFoundException.customer(unknown));

        // when
        MvcTestResult result = createToolCertifications(command);

        // then
        expectNotFound(result, Resource.CUSTOMER);
    }

    // ------------------------------------------------------------------------
    // pauseToolCertification

    @Test
    void pauseToolCertification_passesTheIdsAndIs204() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = pauseToolCertification(customerId, toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectPaused(customerId, toolId);
    }

    @Test
    void pauseToolCertification_unknownCertification_is404() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();
        givenPauseRejectedWith(customerId, toolId, ResourceNotFoundException.toolCertification(customerId, toolId));

        // when
        MvcTestResult result = pauseToolCertification(customerId, toolId);

        // then
        expectNotFound(result, Resource.TOOL_CERTIFICATION);
    }

    @Test
    void pauseToolCertification_withAnInvalidTransition_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();
        givenPauseRejectedWith(customerId, toolId, invalidTransition(ToolCertificationStatus.PAUSED));

        // when
        MvcTestResult result = pauseToolCertification(customerId, toolId);

        // then
        expectInvalidTransition(result);
    }

    // ------------------------------------------------------------------------
    // reactivateToolCertification

    @Test
    void reactivateToolCertification_passesTheIdsAndIs204() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = reactivateToolCertification(customerId, toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectReactivated(customerId, toolId);
    }

    @Test
    void reactivateToolCertification_unknownCertification_is404() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();
        givenReactivateRejectedWith(customerId, toolId, ResourceNotFoundException.toolCertification(customerId, toolId));

        // when
        MvcTestResult result = reactivateToolCertification(customerId, toolId);

        // then
        expectNotFound(result, Resource.TOOL_CERTIFICATION);
    }

    @Test
    void reactivateToolCertification_withAnInvalidTransition_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();
        givenReactivateRejectedWith(customerId, toolId, invalidTransition(ToolCertificationStatus.ACTIVE));

        // when
        MvcTestResult result = reactivateToolCertification(customerId, toolId);

        // then
        expectInvalidTransition(result);
    }

    // ------------------------------------------------------------------------
    // revokeToolCertification

    @Test
    void revokeToolCertification_passesTheIdsAndIs204() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = revokeToolCertification(customerId, toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectRevoked(customerId, toolId);
    }

    @Test
    void revokeToolCertification_unknownCertification_is404() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();
        givenRevokeRejectedWith(customerId, toolId, ResourceNotFoundException.toolCertification(customerId, toolId));

        // when
        MvcTestResult result = revokeToolCertification(customerId, toolId);

        // then
        expectNotFound(result, Resource.TOOL_CERTIFICATION);
    }

    @Test
    void revokeToolCertification_withAnInvalidTransition_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();
        givenRevokeRejectedWith(customerId, toolId, invalidTransition(ToolCertificationStatus.REVOKED));

        // when
        MvcTestResult result = revokeToolCertification(customerId, toolId);

        // then
        expectInvalidTransition(result);
    }

    // ------------------------------------------------------------------------
    // deleteToolCertification

    @Test
    void deleteToolCertification_passesTheIdsAndIs204() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = deleteToolCertification(customerId, toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectDeleted(customerId, toolId);
    }

    @Test
    void deleteToolCertification_unknownCertification_is404() {
        // given
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();
        givenDeleteRejectedWith(customerId, toolId, ResourceNotFoundException.toolCertification(customerId, toolId));

        // when
        MvcTestResult result = deleteToolCertification(customerId, toolId);

        // then
        expectNotFound(result, Resource.TOOL_CERTIFICATION);
    }

    // ------------------------------------------------------------------------
    // given

    private ToolCertificationView givenCertification() {
        ToolCertificationView certification = toolCertificationView().build();
        when(this.toolCertificationReadFacade.getToolCertification(certification.id())).thenReturn(Optional.of(certification));

        return certification;
    }

    private ToolCertificationId givenUnknownCertification() {
        ToolCertificationId unknown = ToolCertificationId.random();
        when(this.toolCertificationReadFacade.getToolCertification(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private ToolCertificationView givenCertificationsOfTheCustomer() {
        ToolCertificationView certification = toolCertificationView().build();
        when(this.toolCertificationReadFacade.getToolCertifications(certification.customerId())).thenReturn(List.of(certification));

        return certification;
    }

    private ToolCertificationView givenCertificationsOfTheTool() {
        ToolCertificationView certification = toolCertificationView().build();
        when(this.toolCertificationReadFacade.getToolCertifications(certification.toolId())).thenReturn(List.of(certification));

        return certification;
    }

    private CustomerId givenNoCertificationsOf(CustomerId customerId) {
        when(this.toolCertificationReadFacade.getToolCertifications(customerId)).thenReturn(List.of());

        return customerId;
    }

    private void givenCreateRejectedWith(CreateToolCertificationsCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.toolCertificationCreate).process(command);
    }

    private void givenPauseRejectedWith(CustomerId customerId, ToolId toolId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolCertificationPause).process(customerId, toolId);
    }

    private void givenReactivateRejectedWith(CustomerId customerId, ToolId toolId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolCertificationReactivate).process(customerId, toolId);
    }

    private void givenRevokeRejectedWith(CustomerId customerId, ToolId toolId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolCertificationRevoke).process(customerId, toolId);
    }

    private void givenDeleteRejectedWith(CustomerId customerId, ToolId toolId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolCertificationDelete).process(customerId, toolId);
    }

    // TC-8, TC-5, TC-1, TC-2 – each rule of the batch with its code
    static Stream<Arguments> rejectionsOfTheBatch() {
        CustomerId customerId = CustomerId.random();
        ToolId toolId = ToolId.random();
        return Stream.of( //
                arguments(named("certifier is no instructor (TC-8)", new CustomerNotInstructorException(customerId, toolId)),
                        CustomerNotInstructorException.CODE), //
                arguments(named("customer is an instructor (TC-5)", new CustomerIsInstructorException(customerId, toolId)),
                        CustomerIsInstructorException.CODE), //
                arguments(named("certification exists (TC-1)", new CertificationAlreadyExistsException(customerId, toolId)),
                        CertificationAlreadyExistsException.CODE), //
                arguments(named("certification revoked (TC-2)", new CertificationPermanentlyRevokedException(customerId, toolId)),
                        CertificationPermanentlyRevokedException.CODE));
    }

    // TC-6 – the day is required, from 01.01.2025 up to today; the field as it follows certifiedBy in the body
    static Stream<Arguments> invalidCertificationDays() {
        return Stream.of( //
                arguments(named("no day", "")), //
                arguments(named("null", ", \"certifiedOn\": null")), //
                arguments(named("tomorrow", ", \"certifiedOn\": \"%s\"".formatted(WorkshopTime.today().plusDays(1)))), //
                arguments(named("before 01.01.2025", ", \"certifiedOn\": \"2024-12-31\"")), //
                arguments(named("a two-digit year", ", \"certifiedOn\": \"0026-10-12\"")), //
                arguments(named("not an ISO date", ", \"certifiedOn\": \"11.12.2026\"")));
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getToolCertification(ToolCertificationId toolCertificationId) {
        return this.mvc.get().uri("/api/v1/tool-certifications/{toolCertificationId}", toolCertificationId.getValue()).exchange();
    }

    private MvcTestResult getToolCertifications() {
        return this.mvc.get().uri("/api/v1/tool-certifications").exchange();
    }

    private MvcTestResult getToolCertifications(CustomerId customerId) {
        return this.mvc.get().uri("/api/v1/tool-certifications").param("customerId", customerId.getValue().toString()).exchange();
    }

    private MvcTestResult getToolCertifications(ToolId toolId) {
        return this.mvc.get().uri("/api/v1/tool-certifications").param("toolId", toolId.getValue().toString()).exchange();
    }

    private MvcTestResult getToolCertifications(CustomerId customerId, ToolId toolId) {
        return this.mvc.get().uri("/api/v1/tool-certifications") //
                .param("customerId", customerId.getValue().toString()) //
                .param("toolId", toolId.getValue().toString()) //
                .exchange();
    }

    private MvcTestResult createToolCertifications(CreateToolCertificationsCommand command) {
        return createToolCertifications(Json.write(command));
    }

    private MvcTestResult createToolCertifications(String body) {
        return this.mvc.post().uri("/api/v1/tool-certifications/batch") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult pauseToolCertification(CustomerId customerId, ToolId toolId) {
        return this.mvc.put().uri("/api/v1/tool-certifications/customers/{customerId}/tools/{toolId}/pause", customerId.getValue(),
                toolId.getValue()).exchange();
    }

    private MvcTestResult reactivateToolCertification(CustomerId customerId, ToolId toolId) {
        return this.mvc.put().uri("/api/v1/tool-certifications/customers/{customerId}/tools/{toolId}/reactivate", customerId.getValue(),
                toolId.getValue()).exchange();
    }

    private MvcTestResult revokeToolCertification(CustomerId customerId, ToolId toolId) {
        return this.mvc.put().uri("/api/v1/tool-certifications/customers/{customerId}/tools/{toolId}/revoke", customerId.getValue(),
                toolId.getValue()).exchange();
    }

    private MvcTestResult deleteToolCertification(CustomerId customerId, ToolId toolId) {
        return this.mvc.delete().uri("/api/v1/tool-certifications/customers/{customerId}/tools/{toolId}", customerId.getValue(),
                toolId.getValue()).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectNotFound(MvcTestResult result, Resource resource) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(resource.name());
    }

    private void expectInvalidTransition(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(InvalidCertificationStateTransitionException.CODE);
    }

    private void expectNothingRead() {
        verifyNoInteractions(this.toolCertificationReadFacade);
    }

    private void expectCreated(CreateToolCertificationsCommand command) {
        verify(this.toolCertificationCreate).process(command);
    }

    private void expectNothingCreated() {
        verify(this.toolCertificationCreate, never()).process(any());
    }

    private void expectPaused(CustomerId customerId, ToolId toolId) {
        verify(this.toolCertificationPause).process(customerId, toolId);
    }

    private void expectReactivated(CustomerId customerId, ToolId toolId) {
        verify(this.toolCertificationReactivate).process(customerId, toolId);
    }

    private void expectRevoked(CustomerId customerId, ToolId toolId) {
        verify(this.toolCertificationRevoke).process(customerId, toolId);
    }

    private void expectDeleted(CustomerId customerId, ToolId toolId) {
        verify(this.toolCertificationDelete).process(customerId, toolId);
    }

    // ------------------------------------------------------------------------
    // helper

    private InvalidCertificationStateTransitionException invalidTransition(ToolCertificationStatus targetStatus) {
        return new InvalidCertificationStateTransitionException(ToolCertificationId.random(), ToolCertificationStatus.REVOKED.name(), targetStatus.name());
    }

}
