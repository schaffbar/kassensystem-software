package de.schaffbar.core_pos.domain.rfid_tag_assignment.web;

import static de.schaffbar.core_pos.builder.ViewBuilder.rfidTagAssignmentHistoryView;
import static de.schaffbar.core_pos.builder.ViewBuilder.rfidTagAssignmentView;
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
import de.schaffbar.core_pos.domain.rfid_tag_assignment.RfidTagAssignmentType;
import de.schaffbar.core_pos.domain.rfid_tag_assignment.RfidTagAssignmentViews.RfidTagAssignmentHistoryView;
import de.schaffbar.core_pos.domain.rfid_tag_assignment.RfidTagAssignmentViews.RfidTagAssignmentView;
import de.schaffbar.core_pos.read_facade.RfidTagAssignmentReadFacade;
import de.schaffbar.core_pos.shared.exception.CustomerHasRfidTagAssignmentException;
import de.schaffbar.core_pos.shared.exception.NoRfidTagAssignedException;
import de.schaffbar.core_pos.shared.exception.NoRfidTagAssignmentWaitingException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.exception.RfidTagAlreadyAssignedException;
import de.schaffbar.core_pos.shared.exception.RfidTagAssignmentAlreadyWaitingException;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.RfidTagId;
import de.schaffbar.core_pos.shared.util.StringToCustomerIdConverter;
import de.schaffbar.core_pos.shared.util.StringToRfidTagIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.RfidTagAssignmentAssignRfidTag;
import de.schaffbar.core_pos.use_case.RfidTagAssignmentCancel;
import de.schaffbar.core_pos.use_case.RfidTagAssignmentRequest;
import de.schaffbar.core_pos.use_case.RfidTagAssignmentUnassignRfidTag;

@ExtendWith(MockitoExtension.class)
class RfidTagAssignmentControllerTest {

    @Mock
    private RfidTagAssignmentReadFacade rfidTagAssignmentReadFacade;

    @Mock
    private RfidTagAssignmentRequest rfidTagAssignmentRequest;

    @Mock
    private RfidTagAssignmentAssignRfidTag rfidTagAssignmentAssignRfidTag;

    @Mock
    private RfidTagAssignmentUnassignRfidTag rfidTagAssignmentUnassignRfidTag;

    @Mock
    private RfidTagAssignmentCancel rfidTagAssignmentCancel;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToCustomerIdConverter());
        conversionService.addConverter(new StringToRfidTagIdConverter());

        RfidTagAssignmentController controller = new RfidTagAssignmentController(this.rfidTagAssignmentReadFacade, this.rfidTagAssignmentRequest,
                this.rfidTagAssignmentAssignRfidTag, this.rfidTagAssignmentUnassignRfidTag, this.rfidTagAssignmentCancel);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getRfidTagAssignments

    @Test
    void getRfidTagAssignments_withoutFilter_returnsAll() {
        // given
        RfidTagAssignmentView assignment = rfidTagAssignmentView().build();
        givenAssignments(assignment);

        // when
        MvcTestResult result = getRfidTagAssignments();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(assignment.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].customerId").isEqualTo(assignment.customerId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].assignmentType").isEqualTo(assignment.assignmentType().name());
        assertThat(result).bodyJson().extractingPath("$[0].status").isEqualTo(assignment.status().name());
        assertThat(result).bodyJson().extractingPath("$[0].rfidTagId").isEqualTo(assignment.rfidTagId().getValue());
        assertThat(result).bodyJson().extractingPath("$[0].assignmentDate").isEqualTo(assignment.assignmentDate().toString());
    }

    @Test
    void getRfidTagAssignments_withCustomerId_returnsTheAssignmentOfTheCustomer() {
        // given
        RfidTagAssignmentView assignment = givenAssignmentOfCustomer();

        // when
        MvcTestResult result = getRfidTagAssignments(assignment.customerId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(assignment.id().getValue().toString());
    }

    @Test
    void getRfidTagAssignments_withCustomerIdWithoutAssignment_returnsAnEmptyList() {
        // given
        CustomerId customerId = givenCustomerWithoutAssignment();

        // when
        MvcTestResult result = getRfidTagAssignments(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(0);
    }

    @Test
    void getRfidTagAssignments_withUnknownCustomerId_is404() {
        // given
        CustomerId unknown = givenUnknownCustomer();

        // when
        MvcTestResult result = getRfidTagAssignments(unknown);

        // then
        expectNotFound(result, Resource.CUSTOMER);
    }

    @Test
    void getRfidTagAssignments_withRfidTagId_returnsTheAssignmentOfTheTag() {
        // given
        RfidTagAssignmentView assignment = givenAssignmentOfTag();

        // when
        MvcTestResult result = getRfidTagAssignments(assignment.rfidTagId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(assignment.id().getValue().toString());
    }

    @Test
    void getRfidTagAssignments_withUnassignedRfidTagId_returnsAnEmptyList() {
        // given
        RfidTagId rfidTagId = givenUnassignedTag();

        // when
        MvcTestResult result = getRfidTagAssignments(rfidTagId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(0);
    }

    @Test
    void getRfidTagAssignments_withBothFilters_filtersByTheTag() {
        // given
        RfidTagAssignmentView assignment = givenAssignmentOfTag();

        // when
        MvcTestResult result = getRfidTagAssignments(CustomerId.random(), assignment.rfidTagId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(assignment.id().getValue().toString());
    }

    // ------------------------------------------------------------------------
    // getRfidTagAssignmentHistory

    @Test
    void getRfidTagAssignmentHistory_returnsAllEntries() {
        // given
        RfidTagAssignmentHistoryView historyEntry = rfidTagAssignmentHistoryView().build();
        givenHistory(historyEntry);

        // when
        MvcTestResult result = getRfidTagAssignmentHistory();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].customerId").isEqualTo(historyEntry.customerId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].rfidTagId").isEqualTo(historyEntry.rfidTagId().getValue());
        assertThat(result).bodyJson().extractingPath("$[0].assignmentType").isEqualTo(historyEntry.assignmentType().name());
        assertThat(result).bodyJson().extractingPath("$[0].assignmentDate").isEqualTo(historyEntry.assignmentDate().toString());
        assertThat(result).bodyJson().extractingPath("$[0].unassignmentDate").isEqualTo(historyEntry.unassignmentDate().toString());
    }

    // ------------------------------------------------------------------------
    // requestRfidTagAssignment

    @Test
    void requestRfidTagAssignment_is204() {
        // given
        CustomerId customerId = CustomerId.random();

        // when
        MvcTestResult result = requestRfidTagAssignment(customerId, RfidTagAssignmentType.TEMPORARY);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectRequested(customerId, RfidTagAssignmentType.TEMPORARY);
    }

    @Test
    void requestRfidTagAssignment_withoutCustomerId_is400() {
        // when
        MvcTestResult result = requestRfidTagAssignment("{\"assignmentType\":\"FIXED\"}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingRequested();
    }

    @Test
    void requestRfidTagAssignment_ofACustomerWithAssignment_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenRequestRejectedWith(customerId, new CustomerHasRfidTagAssignmentException(customerId));

        // when
        MvcTestResult result = requestRfidTagAssignment(customerId, RfidTagAssignmentType.FIXED);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(CustomerHasRfidTagAssignmentException.CODE);
    }

    @Test
    void requestRfidTagAssignment_whileAnotherRequestWaits_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenRequestRejectedWith(customerId, new RfidTagAssignmentAlreadyWaitingException(customerId, CustomerId.random()));

        // when
        MvcTestResult result = requestRfidTagAssignment(customerId, RfidTagAssignmentType.FIXED);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RfidTagAssignmentAlreadyWaitingException.CODE);
    }

    @Test
    void requestRfidTagAssignment_ofAnUnknownCustomer_is404() {
        // given
        CustomerId unknown = CustomerId.random();
        givenRequestRejectedWith(unknown, ResourceNotFoundException.customer(unknown));

        // when
        MvcTestResult result = requestRfidTagAssignment(unknown, RfidTagAssignmentType.FIXED);

        // then
        expectNotFound(result, Resource.CUSTOMER);
    }

    // ------------------------------------------------------------------------
    // assignRfidTag

    @Test
    void assignRfidTag_is204() {
        // given
        RfidTagId rfidTagId = RandomValues.rfidTagId();

        // when
        MvcTestResult result = assignRfidTag(rfidTagId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectAssigned(rfidTagId);
    }

    @Test
    void assignRfidTag_ofAnAssignedTag_is409WithTheCode() {
        // given
        RfidTagId rfidTagId = RandomValues.rfidTagId();
        givenAssignRejectedWith(rfidTagId, new RfidTagAlreadyAssignedException(rfidTagId, CustomerId.random()));

        // when
        MvcTestResult result = assignRfidTag(rfidTagId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RfidTagAlreadyAssignedException.CODE);
    }

    @Test
    void assignRfidTag_withoutWaitingRequest_is409WithTheCode() {
        // given
        RfidTagId rfidTagId = RandomValues.rfidTagId();
        givenAssignRejectedWith(rfidTagId, NoRfidTagAssignmentWaitingException.forRfidTag(rfidTagId));

        // when
        MvcTestResult result = assignRfidTag(rfidTagId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(NoRfidTagAssignmentWaitingException.CODE);
    }

    @Test
    void assignRfidTag_ofAnUnknownTag_is404() {
        // given
        RfidTagId unknown = RandomValues.rfidTagId();
        givenAssignRejectedWith(unknown, ResourceNotFoundException.rfidTag(unknown));

        // when
        MvcTestResult result = assignRfidTag(unknown);

        // then
        expectNotFound(result, Resource.RFID_TAG);
    }

    // ------------------------------------------------------------------------
    // unassignRfidTag

    @Test
    void unassignRfidTag_is204() {
        // given
        CustomerId customerId = CustomerId.random();

        // when
        MvcTestResult result = unassignRfidTag(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectUnassigned(customerId);
    }

    @Test
    void unassignRfidTag_withoutAssignedTag_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenUnassignRejectedWith(customerId, new NoRfidTagAssignedException(customerId));

        // when
        MvcTestResult result = unassignRfidTag(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(NoRfidTagAssignedException.CODE);
    }

    @Test
    void unassignRfidTag_ofAnUnknownCustomer_is404() {
        // given
        CustomerId unknown = CustomerId.random();
        givenUnassignRejectedWith(unknown, ResourceNotFoundException.customer(unknown));

        // when
        MvcTestResult result = unassignRfidTag(unknown);

        // then
        expectNotFound(result, Resource.CUSTOMER);
    }

    @Test
    void unassignRfidTag_withInvalidCustomerId_is400() {
        // when
        MvcTestResult result = unassignRfidTag("not-a-uuid");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingUnassigned();
    }

    // ------------------------------------------------------------------------
    // cancelRfidTagAssignment

    @Test
    void cancelRfidTagAssignment_is204() {
        // given
        CustomerId customerId = CustomerId.random();

        // when
        MvcTestResult result = cancelRfidTagAssignment(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectCancelled(customerId);
    }

    @Test
    void cancelRfidTagAssignment_withoutWaitingRequest_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenCancelRejectedWith(customerId, NoRfidTagAssignmentWaitingException.forCustomer(customerId));

        // when
        MvcTestResult result = cancelRfidTagAssignment(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(NoRfidTagAssignmentWaitingException.CODE);
    }

    @Test
    void cancelRfidTagAssignment_ofAnUnknownCustomer_is404() {
        // given
        CustomerId unknown = CustomerId.random();
        givenCancelRejectedWith(unknown, ResourceNotFoundException.customer(unknown));

        // when
        MvcTestResult result = cancelRfidTagAssignment(unknown);

        // then
        expectNotFound(result, Resource.CUSTOMER);
    }

    @Test
    void cancelRfidTagAssignment_withInvalidCustomerId_is400() {
        // when
        MvcTestResult result = cancelRfidTagAssignment("not-a-uuid");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCancelled();
    }

    // ------------------------------------------------------------------------
    // given

    private void givenAssignments(RfidTagAssignmentView... assignments) {
        when(this.rfidTagAssignmentReadFacade.getRfidTagAssignments()).thenReturn(List.of(assignments));
    }

    private RfidTagAssignmentView givenAssignmentOfCustomer() {
        RfidTagAssignmentView assignment = rfidTagAssignmentView().build();
        when(this.rfidTagAssignmentReadFacade.getRfidTagAssignment(assignment.customerId())).thenReturn(Optional.of(assignment));

        return assignment;
    }

    private CustomerId givenCustomerWithoutAssignment() {
        CustomerId customerId = CustomerId.random();
        when(this.rfidTagAssignmentReadFacade.getRfidTagAssignment(customerId)).thenReturn(Optional.empty());

        return customerId;
    }

    private CustomerId givenUnknownCustomer() {
        CustomerId unknown = CustomerId.random();
        when(this.rfidTagAssignmentReadFacade.getRfidTagAssignment(unknown)).thenThrow(ResourceNotFoundException.customer(unknown));

        return unknown;
    }

    private RfidTagAssignmentView givenAssignmentOfTag() {
        RfidTagAssignmentView assignment = rfidTagAssignmentView().build();
        when(this.rfidTagAssignmentReadFacade.getRfidTagAssignment(assignment.rfidTagId())).thenReturn(Optional.of(assignment));

        return assignment;
    }

    private RfidTagId givenUnassignedTag() {
        RfidTagId rfidTagId = RandomValues.rfidTagId();
        when(this.rfidTagAssignmentReadFacade.getRfidTagAssignment(rfidTagId)).thenReturn(Optional.empty());

        return rfidTagId;
    }

    private void givenHistory(RfidTagAssignmentHistoryView... historyEntries) {
        when(this.rfidTagAssignmentReadFacade.getRfidTagAssignmentHistory()).thenReturn(List.of(historyEntries));
    }

    private void givenRequestRejectedWith(CustomerId customerId, RuntimeException rejection) {
        doThrow(rejection).when(this.rfidTagAssignmentRequest).process(customerId, RfidTagAssignmentType.FIXED);
    }

    private void givenAssignRejectedWith(RfidTagId rfidTagId, RuntimeException rejection) {
        doThrow(rejection).when(this.rfidTagAssignmentAssignRfidTag).process(rfidTagId);
    }

    private void givenUnassignRejectedWith(CustomerId customerId, RuntimeException rejection) {
        doThrow(rejection).when(this.rfidTagAssignmentUnassignRfidTag).process(customerId);
    }

    private void givenCancelRejectedWith(CustomerId customerId, RuntimeException rejection) {
        doThrow(rejection).when(this.rfidTagAssignmentCancel).process(customerId);
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getRfidTagAssignments() {
        return this.mvc.get().uri("/api/v1/rfid-tag-assignments").exchange();
    }

    private MvcTestResult getRfidTagAssignments(CustomerId customerId) {
        return this.mvc.get().uri("/api/v1/rfid-tag-assignments").param("customerId", customerId.getValue().toString()).exchange();
    }

    private MvcTestResult getRfidTagAssignments(RfidTagId rfidTagId) {
        return this.mvc.get().uri("/api/v1/rfid-tag-assignments").param("rfidTagId", rfidTagId.getValue()).exchange();
    }

    private MvcTestResult getRfidTagAssignments(CustomerId customerId, RfidTagId rfidTagId) {
        return this.mvc.get().uri("/api/v1/rfid-tag-assignments") //
                .param("customerId", customerId.getValue().toString()) //
                .param("rfidTagId", rfidTagId.getValue()) //
                .exchange();
    }

    private MvcTestResult getRfidTagAssignmentHistory() {
        return this.mvc.get().uri("/api/v1/rfid-tag-assignments/history").exchange();
    }

    private MvcTestResult requestRfidTagAssignment(CustomerId customerId, RfidTagAssignmentType assignmentType) {
        return requestRfidTagAssignment("{\"customerId\":\"" + customerId.getValue() + "\",\"assignmentType\":\"" + assignmentType + "\"}");
    }

    private MvcTestResult requestRfidTagAssignment(String body) {
        return this.mvc.post().uri("/api/v1/rfid-tag-assignments") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult assignRfidTag(RfidTagId rfidTagId) {
        return this.mvc.put().uri("/api/v1/rfid-tag-assignments/assign") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content("{\"rfidTagId\":\"" + rfidTagId.getValue() + "\"}") //
                .exchange();
    }

    private MvcTestResult unassignRfidTag(CustomerId customerId) {
        return unassignRfidTag(customerId.getValue().toString());
    }

    private MvcTestResult unassignRfidTag(String customerId) {
        return this.mvc.put().uri("/api/v1/rfid-tag-assignments/{customerId}/unassign", customerId).exchange();
    }

    private MvcTestResult cancelRfidTagAssignment(CustomerId customerId) {
        return cancelRfidTagAssignment(customerId.getValue().toString());
    }

    private MvcTestResult cancelRfidTagAssignment(String customerId) {
        return this.mvc.put().uri("/api/v1/rfid-tag-assignments/{customerId}/cancel", customerId).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectNotFound(MvcTestResult result, Resource resource) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(resource.name());
    }

    private void expectRequested(CustomerId customerId, RfidTagAssignmentType assignmentType) {
        verify(this.rfidTagAssignmentRequest).process(customerId, assignmentType);
    }

    private void expectNothingRequested() {
        verify(this.rfidTagAssignmentRequest, never()).process(any(), any());
    }

    private void expectAssigned(RfidTagId rfidTagId) {
        verify(this.rfidTagAssignmentAssignRfidTag).process(rfidTagId);
    }

    private void expectUnassigned(CustomerId customerId) {
        verify(this.rfidTagAssignmentUnassignRfidTag).process(customerId);
    }

    private void expectNothingUnassigned() {
        verify(this.rfidTagAssignmentUnassignRfidTag, never()).process(any());
    }

    private void expectCancelled(CustomerId customerId) {
        verify(this.rfidTagAssignmentCancel).process(customerId);
    }

    private void expectNothingCancelled() {
        verify(this.rfidTagAssignmentCancel, never()).process(any());
    }

}
