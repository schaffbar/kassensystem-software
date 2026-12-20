package de.schaffbar.core_pos.domain.workshop_session.web;

import static de.schaffbar.core_pos.builder.ViewBuilder.finishedToolUsageView;
import static de.schaffbar.core_pos.builder.ViewBuilder.finishedWorkshopUsageView;
import static de.schaffbar.core_pos.builder.ViewBuilder.openWorkshopSessionView;
import static de.schaffbar.core_pos.builder.ViewBuilder.openWorkshopSessionWithUsagesView;
import static de.schaffbar.core_pos.builder.ViewBuilder.toolUsageSummaryView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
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
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import de.schaffbar.core_pos.domain.tool_usage.ToolUsageViews.ToolUsageView;
import de.schaffbar.core_pos.domain.workshop_session.WorkshopSessionViews.WorkshopSessionView;
import de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageViews.WorkshopUsageView;
import de.schaffbar.core_pos.read_facade.OpenWorkshopSessionViews.OpenWorkshopSessionView;
import de.schaffbar.core_pos.read_facade.OpenWorkshopSessionViews.ToolUsageSummaryView;
import de.schaffbar.core_pos.read_facade.WorkshopSessionReadFacade;
import de.schaffbar.core_pos.shared.billing.BillableDuration;
import de.schaffbar.core_pos.shared.billing.BillingUnit;
import de.schaffbar.core_pos.shared.exception.NoOpenWorkshopSessionException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.exception.RunningToolUsageExistsForSessionException;
import de.schaffbar.core_pos.shared.exception.RunningWorkshopUsageExistsForSessionException;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.ToolId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;
import de.schaffbar.core_pos.shared.util.StringToCustomerIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.WorkshopSessionClose;

@ExtendWith(MockitoExtension.class)
class WorkshopSessionControllerTest {

    @Mock
    private WorkshopSessionReadFacade workshopSessionReadFacade;

    @Mock
    private WorkshopSessionClose workshopSessionClose;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToCustomerIdConverter());

        WorkshopSessionController controller = new WorkshopSessionController(this.workshopSessionReadFacade, this.workshopSessionClose);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getOpenWorkshopSession

    @Test
    void getOpenWorkshopSession_returnsTheSessionWithItsUsagesAndTotals() {
        // given
        OpenWorkshopSessionView open = givenOpenSession();
        WorkshopSessionView session = open.session();
        WorkshopUsageView workshopUsage = open.workshopUsages().getFirst();
        ToolUsageSummaryView summary = open.toolUsageSummaries().getFirst();
        ToolUsageView toolUsage = summary.usages().getFirst();

        // when
        MvcTestResult result = getOpenWorkshopSession(session.customerId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(session.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.customerId").isEqualTo(session.customerId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.startTime").isEqualTo(session.startTime().toString());
        assertThat(result).bodyJson().extractingPath("$.closeTime").isNull();
        assertThat(result).bodyJson().extractingPath("$.status").isEqualTo(session.status().name());
        assertThat(result).bodyJson().extractingPath("$.totalWorkshopDurationInMinutes") //
                .asNumber().extracting(Number::longValue).isEqualTo(open.workshopTotal().minutes());
        assertThat(result).bodyJson().extractingPath("$.totalWorkshopUnits") //
                .asNumber().extracting(Number::longValue).isEqualTo(open.workshopTotal().units());
        assertThat(result).bodyJson().extractingPath("$.workshopUsages").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].id").isEqualTo(workshopUsage.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].entryTime").isEqualTo(workshopUsage.entryTime().toString());
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].exitTime").isNull();
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].entrySource").isEqualTo(workshopUsage.entrySource().name());
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].exitSource").isNull();
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].toolId").isEqualTo(summary.toolId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].toolName").isEqualTo(summary.toolName());
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].running").isEqualTo(summary.running());
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].totalDurationInMinutes") //
                .asNumber().extracting(Number::longValue).isEqualTo(summary.total().minutes());
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].totalUnits") //
                .asNumber().extracting(Number::longValue).isEqualTo(summary.total().units());
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].usages[0].id").isEqualTo(toolUsage.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].usages[0].startTime").isEqualTo(toolUsage.startTime().toString());
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].usages[0].endTime").isEqualTo(toolUsage.endTime().toString());
    }

    @Test
    void getOpenWorkshopSession_usageClosedInItsFirstSecond_isSent() {
        // given
        OpenWorkshopSessionView open = givenOpenSessionWithUsagesClosedInTheirFirstSecond();

        // when
        MvcTestResult result = getOpenWorkshopSession(open.session().customerId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].durationInMinutes").isEqualTo(0);
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].unitsUsed").isEqualTo(0);
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].usages[0].durationInMinutes").isEqualTo(0);
        assertThat(result).bodyJson().extractingPath("$.toolUsageSummaries[0].usages[0].unitsUsed").isEqualTo(0);
    }

    // WU-10 – where the visit was checked in and out
    @Test
    void getOpenWorkshopSession_finishedVisit_isSentWithItsEntryAndExitSource() {
        // given
        OpenWorkshopSessionView open = givenOpenSessionWithAFinishedVisit();
        WorkshopUsageView visit = open.workshopUsages().getFirst();

        // when
        MvcTestResult result = getOpenWorkshopSession(open.session().customerId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].exitTime").isEqualTo(visit.exitTime().toString());
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].entrySource").isEqualTo(visit.entrySource().name());
        assertThat(result).bodyJson().extractingPath("$.workshopUsages[0].exitSource").isEqualTo(visit.exitSource().name());
    }

    @Test
    void getOpenWorkshopSession_withoutOpenSession_is200WithAnEmptyBody() {
        // given
        CustomerId customerId = givenNoOpenSession();

        // when
        MvcTestResult result = getOpenWorkshopSession(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).hasBodyTextEqualTo("");
    }

    @Test
    void getOpenWorkshopSession_unknownCustomer_is404() {
        // given
        CustomerId unknown = givenUnknownCustomer();

        // when
        MvcTestResult result = getOpenWorkshopSession(unknown);

        // then
        expectNotFound(result);
    }

    // ------------------------------------------------------------------------
    // closeWorkshopSession

    @Test
    void closeWorkshopSession_passesTheCustomerAndIs204() {
        // given
        CustomerId customerId = CustomerId.random();

        // when
        MvcTestResult result = closeWorkshopSession(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectClosed(customerId);
    }

    // WS-5 – the one the API can get: checking out first stops the tools, so a running tool comes only with a running visit
    @Test
    void closeWorkshopSession_whileThePersonIsInTheWorkshop_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenCloseRejectedWith(customerId, new RunningWorkshopUsageExistsForSessionException(WorkshopSessionId.random()));

        // when
        MvcTestResult result = closeWorkshopSession(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RunningWorkshopUsageExistsForSessionException.CODE);
    }

    @Test
    void closeWorkshopSession_withARunningToolUsage_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenCloseRejectedWith(customerId, new RunningToolUsageExistsForSessionException(WorkshopSessionId.random()));

        // when
        MvcTestResult result = closeWorkshopSession(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RunningToolUsageExistsForSessionException.CODE);
    }

    @Test
    void closeWorkshopSession_withoutOpenSession_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenCloseRejectedWith(customerId, new NoOpenWorkshopSessionException(customerId));

        // when
        MvcTestResult result = closeWorkshopSession(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(NoOpenWorkshopSessionException.CODE);
    }

    @Test
    void closeWorkshopSession_unknownCustomer_is404() {
        // given
        CustomerId unknown = CustomerId.random();
        givenCloseRejectedWith(unknown, ResourceNotFoundException.customer(unknown));

        // when
        MvcTestResult result = closeWorkshopSession(unknown);

        // then
        expectNotFound(result);
    }

    // ------------------------------------------------------------------------
    // given

    private OpenWorkshopSessionView givenOpenSession() {
        WorkshopSessionView session = openWorkshopSessionView().build();
        OpenWorkshopSessionView open = openWorkshopSessionWithUsagesView(session).build();
        when(this.workshopSessionReadFacade.getOpenWorkshopSession(session.customerId())).thenReturn(Optional.of(open));

        return open;
    }

    // a visit and a tool usage that ended in the second they started (times truncated to seconds): 0 minutes, 0 units
    private OpenWorkshopSessionView givenOpenSessionWithUsagesClosedInTheirFirstSecond() {
        WorkshopSessionView session = openWorkshopSessionView().build();
        Instant start = Instant.now().minusSeconds(60).truncatedTo(ChronoUnit.SECONDS);
        ToolId toolId = ToolId.random();
        WorkshopUsageView visit = finishedWorkshopUsageView() //
                .workshopSessionId(session.id()) //
                .entryTime(start) //
                .exitTime(start) //
                .billableDuration(BillableDuration.between(start, start, BillingUnit.HOUR)) //
                .build();
        ToolUsageView toolUsage = finishedToolUsageView(toolId) //
                .workshopSessionId(session.id()) //
                .startTime(start) //
                .endTime(start) //
                .billableDuration(BillableDuration.between(start, start, BillingUnit.SIX_MINUTES)) //
                .build();
        OpenWorkshopSessionView open = openWorkshopSessionWithUsagesView(session) //
                .workshopUsages(List.of(visit)) //
                .toolUsageSummaries(List.of(toolUsageSummaryView(toolId).usages(List.of(toolUsage)).build())) //
                .build();
        when(this.workshopSessionReadFacade.getOpenWorkshopSession(session.customerId())).thenReturn(Optional.of(open));

        return open;
    }

    private OpenWorkshopSessionView givenOpenSessionWithAFinishedVisit() {
        WorkshopSessionView session = openWorkshopSessionView().build();
        WorkshopUsageView visit = finishedWorkshopUsageView().workshopSessionId(session.id()).build();
        OpenWorkshopSessionView open = openWorkshopSessionWithUsagesView(session).workshopUsages(List.of(visit)).build();
        when(this.workshopSessionReadFacade.getOpenWorkshopSession(session.customerId())).thenReturn(Optional.of(open));

        return open;
    }

    private CustomerId givenNoOpenSession() {
        CustomerId customerId = CustomerId.random();
        when(this.workshopSessionReadFacade.getOpenWorkshopSession(customerId)).thenReturn(Optional.empty());

        return customerId;
    }

    private CustomerId givenUnknownCustomer() {
        CustomerId unknown = CustomerId.random();
        when(this.workshopSessionReadFacade.getOpenWorkshopSession(unknown)).thenThrow(ResourceNotFoundException.customer(unknown));

        return unknown;
    }

    private void givenCloseRejectedWith(CustomerId customerId, RuntimeException rejection) {
        doThrow(rejection).when(this.workshopSessionClose).process(customerId);
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getOpenWorkshopSession(CustomerId customerId) {
        return this.mvc.get().uri("/api/v1/workshop-sessions/{customerId}/open", customerId.getValue()).exchange();
    }

    private MvcTestResult closeWorkshopSession(CustomerId customerId) {
        return this.mvc.put().uri("/api/v1/workshop-sessions/{customerId}/close", customerId.getValue()).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectNotFound(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(Resource.CUSTOMER.name());
    }

    private void expectClosed(CustomerId customerId) {
        verify(this.workshopSessionClose).process(customerId);
    }

}
