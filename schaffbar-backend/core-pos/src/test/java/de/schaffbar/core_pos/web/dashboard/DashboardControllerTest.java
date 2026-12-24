package de.schaffbar.core_pos.web.dashboard;

import static de.schaffbar.core_pos.builder.ViewBuilder.activeToolUsageView;
import static de.schaffbar.core_pos.builder.ViewBuilder.activeWorkshopUserView;
import static de.schaffbar.core_pos.builder.ViewBuilder.visitorsTodayView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.util.List;

import jakarta.validation.Validation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import de.schaffbar.core_pos.read_facade.DashboardReadFacade;
import de.schaffbar.core_pos.read_facade.DashboardViews.ActiveToolUsageView;
import de.schaffbar.core_pos.read_facade.DashboardViews.ActiveWorkshopUserView;
import de.schaffbar.core_pos.read_facade.DashboardViews.VisitorsTodayView;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;

@ExtendWith(MockitoExtension.class)
class DashboardControllerTest {

    @Mock
    private DashboardReadFacade dashboardReadFacade;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DashboardController controller = new DashboardController(this.dashboardReadFacade);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getActiveWorkshopUsers

    @Test
    void getActiveWorkshopUsers_returnsThePeopleInTheWorkshop() {
        // given
        ActiveWorkshopUserView user = activeWorkshopUserView().build();
        givenActiveWorkshopUsers(user);

        // when
        MvcTestResult result = getActiveWorkshopUsers();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].customerId").isEqualTo(user.customerId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].firstName").isEqualTo(user.firstName());
        assertThat(result).bodyJson().extractingPath("$[0].lastName").isEqualTo(user.lastName());
        assertThat(result).bodyJson().extractingPath("$[0].entryTime").isEqualTo(user.entryTime().toString());
    }

    @Test
    void getActiveWorkshopUsers_withNobodyInTheWorkshop_isAnEmptyList() {
        // given
        givenNobodyInTheWorkshop();

        // when
        MvcTestResult result = getActiveWorkshopUsers();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(0);
    }

    // ------------------------------------------------------------------------
    // getActiveToolUsages

    @Test
    void getActiveToolUsages_returnsTheRunningToolsWithThePersonUsingThem() {
        // given
        ActiveToolUsageView toolUsage = activeToolUsageView().build();
        givenActiveToolUsages(toolUsage);

        // when
        MvcTestResult result = getActiveToolUsages();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].toolId").isEqualTo(toolUsage.toolId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].toolName").isEqualTo(toolUsage.toolName());
        assertThat(result).bodyJson().extractingPath("$[0].customerId").isEqualTo(toolUsage.customerId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].firstName").isEqualTo(toolUsage.firstName());
        assertThat(result).bodyJson().extractingPath("$[0].lastName").isEqualTo(toolUsage.lastName());
    }

    @Test
    void getActiveToolUsages_withNoToolRunning_isAnEmptyList() {
        // given
        givenNoToolRunning();

        // when
        MvcTestResult result = getActiveToolUsages();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(0);
    }

    // ------------------------------------------------------------------------
    // getVisitorsToday

    @Test
    void getVisitorsToday_returnsTheVisitorsAndThoseCheckedOut() {
        // given
        VisitorsTodayView view = visitorsTodayView().build();
        givenVisitorsToday(view);

        // when
        MvcTestResult result = getVisitorsToday();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.visitors").asNumber().extracting(Number::longValue).isEqualTo(view.visitors());
        assertThat(result).bodyJson().extractingPath("$.checkedOut").asNumber().extracting(Number::longValue).isEqualTo(view.checkedOut());
    }

    // every morning before the first check-in – zero is a valid answer, not a broken one
    @Test
    void getVisitorsToday_nobodyYet_sendsZero() {
        // given
        givenVisitorsToday(visitorsTodayView().visitors(0).checkedOut(0).build());

        // when
        MvcTestResult result = getVisitorsToday();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.visitors").isEqualTo(0);
        assertThat(result).bodyJson().extractingPath("$.checkedOut").isEqualTo(0);
    }

    // ------------------------------------------------------------------------
    // given

    private void givenActiveWorkshopUsers(ActiveWorkshopUserView... users) {
        when(this.dashboardReadFacade.getActiveWorkshopUsers()).thenReturn(List.of(users));
    }

    private void givenNobodyInTheWorkshop() {
        givenActiveWorkshopUsers();
    }

    private void givenActiveToolUsages(ActiveToolUsageView... toolUsages) {
        when(this.dashboardReadFacade.getActiveToolUsages()).thenReturn(List.of(toolUsages));
    }

    private void givenNoToolRunning() {
        givenActiveToolUsages();
    }

    private void givenVisitorsToday(VisitorsTodayView view) {
        when(this.dashboardReadFacade.getVisitorsToday()).thenReturn(view);
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getActiveWorkshopUsers() {
        return this.mvc.get().uri("/api/v1/dashboard/active-users").exchange();
    }

    private MvcTestResult getActiveToolUsages() {
        return this.mvc.get().uri("/api/v1/dashboard/active-tools").exchange();
    }

    private MvcTestResult getVisitorsToday() {
        return this.mvc.get().uri("/api/v1/dashboard/visitors-today").exchange();
    }

}
