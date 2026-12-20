package de.schaffbar.core_pos.domain.workshop_usage.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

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

import de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageSource;
import de.schaffbar.core_pos.shared.exception.CustomerAlreadyInWorkshopException;
import de.schaffbar.core_pos.shared.exception.NoOpenWorkshopSessionException;
import de.schaffbar.core_pos.shared.exception.NoRunningWorkshopUsageFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.util.StringToCustomerIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.WorkshopUsageStart;
import de.schaffbar.core_pos.use_case.WorkshopUsageStop;

@ExtendWith(MockitoExtension.class)
class WorkshopUsageControllerTest {

    @Mock
    private WorkshopUsageStart workshopUsageStart;

    @Mock
    private WorkshopUsageStop workshopUsageStop;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToCustomerIdConverter());

        WorkshopUsageController controller = new WorkshopUsageController(this.workshopUsageStart, this.workshopUsageStop);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // checkIn

    // WU-10 – a check-in in the portal
    @Test
    void checkIn_checksThePersonInFromThePortalAndIs204() {
        // given
        CustomerId customerId = CustomerId.random();

        // when
        MvcTestResult result = checkIn(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(result).hasBodyTextEqualTo("");
        expectCheckedInFromThePortal(customerId);
    }

    // WU-1
    @Test
    void checkIn_ofAPersonInTheWorkshop_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenCheckInRejectedWith(customerId, new CustomerAlreadyInWorkshopException(customerId));

        // when
        MvcTestResult result = checkIn(customerId);

        // then
        expectConflict(result, CustomerAlreadyInWorkshopException.CODE);
    }

    @Test
    void checkIn_unknownCustomer_is404() {
        // given
        CustomerId unknown = CustomerId.random();
        givenCheckInRejectedWith(unknown, ResourceNotFoundException.customer(unknown));

        // when
        MvcTestResult result = checkIn(unknown);

        // then
        expectNotFound(result);
    }

    @Test
    void checkIn_withInvalidCustomerId_is400() {
        // when
        MvcTestResult result = checkIn("not-a-uuid");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCheckedIn();
    }

    // ------------------------------------------------------------------------
    // checkOut

    // WU-10 – a check-out in the portal
    @Test
    void checkOut_checksThePersonOutFromThePortalAndIs204() {
        // given
        CustomerId customerId = CustomerId.random();

        // when
        MvcTestResult result = checkOut(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(result).hasBodyTextEqualTo("");
        expectCheckedOutFromThePortal(customerId);
    }

    // WU-2
    @Test
    void checkOut_ofAPersonWhoLeft_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenCheckOutRejectedWith(customerId, new NoRunningWorkshopUsageFoundException(customerId));

        // when
        MvcTestResult result = checkOut(customerId);

        // then
        expectConflict(result, NoRunningWorkshopUsageFoundException.CODE);
    }

    // WU-9
    @Test
    void checkOut_withoutOpenSession_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenCheckOutRejectedWith(customerId, new NoOpenWorkshopSessionException(customerId));

        // when
        MvcTestResult result = checkOut(customerId);

        // then
        expectConflict(result, NoOpenWorkshopSessionException.CODE);
    }

    @Test
    void checkOut_unknownCustomer_is404() {
        // given
        CustomerId unknown = CustomerId.random();
        givenCheckOutRejectedWith(unknown, ResourceNotFoundException.customer(unknown));

        // when
        MvcTestResult result = checkOut(unknown);

        // then
        expectNotFound(result);
    }

    @Test
    void checkOut_withInvalidCustomerId_is400() {
        // when
        MvcTestResult result = checkOut("not-a-uuid");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCheckedOut();
    }

    // ------------------------------------------------------------------------
    // given

    private void givenCheckInRejectedWith(CustomerId customerId, RuntimeException rejection) {
        doThrow(rejection).when(this.workshopUsageStart).process(customerId, WorkshopUsageSource.PORTAL);
    }

    private void givenCheckOutRejectedWith(CustomerId customerId, RuntimeException rejection) {
        doThrow(rejection).when(this.workshopUsageStop).process(customerId, WorkshopUsageSource.PORTAL);
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult checkIn(CustomerId customerId) {
        return checkIn(customerId.getValue().toString());
    }

    private MvcTestResult checkIn(String customerId) {
        return this.mvc.put().uri("/api/v1/workshop-usages/{customerId}/check-in", customerId).exchange();
    }

    private MvcTestResult checkOut(CustomerId customerId) {
        return checkOut(customerId.getValue().toString());
    }

    private MvcTestResult checkOut(String customerId) {
        return this.mvc.put().uri("/api/v1/workshop-usages/{customerId}/check-out", customerId).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectConflict(MvcTestResult result, String code) {
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(code);
    }

    private void expectNotFound(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(Resource.CUSTOMER.name());
    }

    private void expectCheckedInFromThePortal(CustomerId customerId) {
        verify(this.workshopUsageStart).process(customerId, WorkshopUsageSource.PORTAL);
    }

    private void expectCheckedOutFromThePortal(CustomerId customerId) {
        verify(this.workshopUsageStop).process(customerId, WorkshopUsageSource.PORTAL);
    }

    private void expectNothingCheckedIn() {
        verifyNoInteractions(this.workshopUsageStart);
    }

    private void expectNothingCheckedOut() {
        verifyNoInteractions(this.workshopUsageStop);
    }

}
