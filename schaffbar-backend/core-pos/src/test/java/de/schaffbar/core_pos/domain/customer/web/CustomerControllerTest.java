package de.schaffbar.core_pos.domain.customer.web;

import static de.schaffbar.core_pos.builder.CommandBuilder.changeCustomerAddressCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.changeCustomerContactCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.createCustomerCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.updateCustomerCommand;
import static de.schaffbar.core_pos.builder.ViewBuilder.customerView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Named.named;
import static org.junit.jupiter.params.provider.Arguments.arguments;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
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

import de.schaffbar.core_pos.domain.customer.CustomerCommands.ChangeCustomerAddressCommand;
import de.schaffbar.core_pos.domain.customer.CustomerCommands.ChangeCustomerContactCommand;
import de.schaffbar.core_pos.domain.customer.CustomerCommands.CreateCustomerCommand;
import de.schaffbar.core_pos.domain.customer.CustomerCommands.UpdateCustomerCommand;
import de.schaffbar.core_pos.domain.customer.CustomerViews.CustomerView;
import de.schaffbar.core_pos.read_facade.CustomerReadFacade;
import de.schaffbar.core_pos.shared.exception.CustomerHasOpenWorkshopSessionException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.time.WorkshopTime;
import de.schaffbar.core_pos.shared.util.StringToCustomerIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.CustomerChangeAddress;
import de.schaffbar.core_pos.use_case.CustomerChangeContact;
import de.schaffbar.core_pos.use_case.CustomerCreate;
import de.schaffbar.core_pos.use_case.CustomerDelete;
import de.schaffbar.core_pos.use_case.CustomerUpdate;

@ExtendWith(MockitoExtension.class)
class CustomerControllerTest {

    @Mock
    private CustomerReadFacade customerReadFacade;

    @Mock
    private CustomerCreate customerCreate;

    @Mock
    private CustomerUpdate customerUpdate;

    @Mock
    private CustomerChangeContact customerChangeContact;

    @Mock
    private CustomerChangeAddress customerChangeAddress;

    @Mock
    private CustomerDelete customerDelete;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToCustomerIdConverter());

        CustomerController controller = new CustomerController(this.customerReadFacade, this.customerCreate, this.customerUpdate, this.customerChangeContact,
                this.customerChangeAddress, this.customerDelete);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getCustomers

    @Test
    void getCustomers_returnsAll() {
        // given
        CustomerView customer = customerView().phone("030 123456").build();
        givenCustomers(customer);

        // when
        MvcTestResult result = getCustomers();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(customer.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].firstName").isEqualTo(customer.firstName());
        assertThat(result).bodyJson().extractingPath("$[0].lastName").isEqualTo(customer.lastName());
        assertThat(result).bodyJson().extractingPath("$[0].dateOfBirth").isEqualTo(customer.dateOfBirth().toString());
        assertThat(result).bodyJson().extractingPath("$[0].ageGroup").isEqualTo(customer.ageGroup().name());
        assertThat(result).bodyJson().extractingPath("$[0].clubMember").isEqualTo(customer.clubMember());
        assertThat(result).bodyJson().extractingPath("$[0].email").isEqualTo(customer.email());
        assertThat(result).bodyJson().extractingPath("$[0].phone").isEqualTo(customer.phone());
        assertThat(result).bodyJson().extractingPath("$[0].address.addressLine1").isEqualTo(customer.address().addressLine1());
        assertThat(result).bodyJson().extractingPath("$[0].address.postalCode").isEqualTo(customer.address().postalCode());
        assertThat(result).bodyJson().extractingPath("$[0].address.city").isEqualTo(customer.address().city());
        assertThat(result).bodyJson().extractingPath("$[0].address.country").isEqualTo(customer.address().country());
        assertThat(result).bodyJson().extractingPath("$[0].createdAt").isEqualTo(customer.createdAt().toString());
        assertThat(result).bodyJson().extractingPath("$[0].updatedAt").isEqualTo(customer.updatedAt().toString());
    }

    // ------------------------------------------------------------------------
    // getCustomer

    @Test
    void getCustomer_returnsTheCustomer() {
        // given
        CustomerView customer = givenCustomer();

        // when
        MvcTestResult result = getCustomer(customer.id());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(customer.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.firstName").isEqualTo(customer.firstName());
        assertThat(result).bodyJson().extractingPath("$.lastName").isEqualTo(customer.lastName());
        assertThat(result).bodyJson().extractingPath("$.dateOfBirth").isEqualTo(customer.dateOfBirth().toString());
        assertThat(result).bodyJson().extractingPath("$.ageGroup").isEqualTo(customer.ageGroup().name());
        assertThat(result).bodyJson().extractingPath("$.clubMember").isEqualTo(customer.clubMember());
        assertThat(result).bodyJson().extractingPath("$.email").isEqualTo(customer.email());
        assertThat(result).bodyJson().extractingPath("$.address.addressLine1").isEqualTo(customer.address().addressLine1());
        assertThat(result).bodyJson().extractingPath("$.address.postalCode").isEqualTo(customer.address().postalCode());
        assertThat(result).bodyJson().extractingPath("$.address.city").isEqualTo(customer.address().city());
        assertThat(result).bodyJson().extractingPath("$.address.country").isEqualTo(customer.address().country());
        assertThat(result).bodyJson().extractingPath("$.createdAt").isEqualTo(customer.createdAt().toString());
        assertThat(result).bodyJson().extractingPath("$.updatedAt").isEqualTo(customer.updatedAt().toString());
    }

    @Test
    void getCustomer_unknownId_is404() {
        // given
        CustomerId unknown = givenUnknownCustomer();

        // when
        MvcTestResult result = getCustomer(unknown);

        // then
        expectCustomerNotFound(result);
    }

    // ------------------------------------------------------------------------
    // createCustomer

    @Test
    void createCustomer_returns201WithTheLocation() {
        // given
        CreateCustomerCommand command = createCustomerCommand().build();
        CustomerId customerId = givenCreatedCustomer(command);

        // when
        MvcTestResult result = createCustomer(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CREATED);
        assertThat(result).hasHeader("Location", "/api/v1/customers/" + customerId.getValue());
    }

    @ParameterizedTest
    @MethodSource("invalidCreateCustomerCommands")
    void createCustomer_withAnInvalidValue_is400(CreateCustomerCommand command) {
        // when
        MvcTestResult result = createCustomer(command);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    // ------------------------------------------------------------------------
    // updateCustomer

    @Test
    void updateCustomer_passesTheCommandAndIs204() {
        // given
        UpdateCustomerCommand command = updateCustomerCommand().build();

        // when
        MvcTestResult result = updateCustomer(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectUpdated(command);
    }

    @ParameterizedTest
    @MethodSource("invalidUpdateCustomerCommands")
    void updateCustomer_withAnInvalidValue_is400(UpdateCustomerCommand command) {
        // when
        MvcTestResult result = updateCustomer(command);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingUpdated();
    }

    @Test
    void updateCustomer_unknownId_is404() {
        // given
        UpdateCustomerCommand command = updateCustomerCommand().build();
        givenUpdateRejectedWith(command, ResourceNotFoundException.customer(command.id()));

        // when
        MvcTestResult result = updateCustomer(command);

        // then
        expectCustomerNotFound(result);
    }

    // ------------------------------------------------------------------------
    // changeCustomerContact

    @Test
    void changeCustomerContact_passesTheCommandAndIs204() {
        // given
        ChangeCustomerContactCommand command = changeCustomerContactCommand().build();

        // when
        MvcTestResult result = changeCustomerContact(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectContactChanged(command);
    }

    @ParameterizedTest
    @MethodSource("invalidChangeCustomerContactCommands")
    void changeCustomerContact_withAnInvalidValue_is400(ChangeCustomerContactCommand command) {
        // when
        MvcTestResult result = changeCustomerContact(command);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectContactNotChanged();
    }

    @Test
    void changeCustomerContact_unknownId_is404() {
        // given
        ChangeCustomerContactCommand command = changeCustomerContactCommand().build();
        givenChangeContactRejectedWith(command, ResourceNotFoundException.customer(command.id()));

        // when
        MvcTestResult result = changeCustomerContact(command);

        // then
        expectCustomerNotFound(result);
    }

    // ------------------------------------------------------------------------
    // changeCustomerAddress

    @Test
    void changeCustomerAddress_passesTheCommandAndIs204() {
        // given
        ChangeCustomerAddressCommand command = changeCustomerAddressCommand().build();

        // when
        MvcTestResult result = changeCustomerAddress(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectAddressChanged(command);
    }

    @ParameterizedTest
    @MethodSource("invalidChangeCustomerAddressCommands")
    void changeCustomerAddress_withAnInvalidValue_is400(ChangeCustomerAddressCommand command) {
        // when
        MvcTestResult result = changeCustomerAddress(command);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectAddressNotChanged();
    }

    @Test
    void changeCustomerAddress_unknownId_is404() {
        // given
        ChangeCustomerAddressCommand command = changeCustomerAddressCommand().build();
        givenChangeAddressRejectedWith(command, ResourceNotFoundException.customer(command.id()));

        // when
        MvcTestResult result = changeCustomerAddress(command);

        // then
        expectCustomerNotFound(result);
    }

    // ------------------------------------------------------------------------
    // deleteCustomer

    @Test
    void deleteCustomer_is204() {
        // given
        CustomerId customerId = CustomerId.random();

        // when
        MvcTestResult result = deleteCustomer(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectDeleted(customerId);
    }

    @Test
    void deleteCustomer_withOpenSession_is409WithTheCode() {
        // given
        CustomerId customerId = CustomerId.random();
        givenDeleteRejectedWith(customerId, new CustomerHasOpenWorkshopSessionException(customerId));

        // when
        MvcTestResult result = deleteCustomer(customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(CustomerHasOpenWorkshopSessionException.CODE);
    }

    @Test
    void deleteCustomer_unknownId_is404() {
        // given
        CustomerId unknown = CustomerId.random();
        givenDeleteRejectedWith(unknown, ResourceNotFoundException.customer(unknown));

        // when
        MvcTestResult result = deleteCustomer(unknown);

        // then
        expectCustomerNotFound(result);
    }

    // ------------------------------------------------------------------------
    // given

    private void givenCustomers(CustomerView... customers) {
        when(this.customerReadFacade.getCustomers()).thenReturn(List.of(customers));
    }

    private CustomerView givenCustomer() {
        CustomerView customer = customerView().build();
        when(this.customerReadFacade.getCustomer(customer.id())).thenReturn(Optional.of(customer));

        return customer;
    }

    private CustomerId givenUnknownCustomer() {
        CustomerId unknown = CustomerId.random();
        when(this.customerReadFacade.getCustomer(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private CustomerId givenCreatedCustomer(CreateCustomerCommand command) {
        CustomerId customerId = CustomerId.random();
        when(this.customerCreate.process(command)).thenReturn(customerId);

        return customerId;
    }

    private void givenUpdateRejectedWith(UpdateCustomerCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.customerUpdate).process(command);
    }

    private void givenChangeContactRejectedWith(ChangeCustomerContactCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.customerChangeContact).process(command);
    }

    private void givenChangeAddressRejectedWith(ChangeCustomerAddressCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.customerChangeAddress).process(command);
    }

    private void givenDeleteRejectedWith(CustomerId customerId, RuntimeException rejection) {
        doThrow(rejection).when(this.customerDelete).process(customerId);
    }

    // C-1, C-2, C-3, C-6, C-7, C-8 – each format rule of the request body once
    static Stream<Arguments> invalidCreateCustomerCommands() {
        return Stream.of( //
                arguments(named("blank first name (C-1)", createCustomerCommand().firstName(" ").build())), //
                arguments(named("blank last name (C-1)", createCustomerCommand().lastName(" ").build())), //
                arguments(named("blank email (C-1)", createCustomerCommand().email(" ").build())), //
                arguments(named("no date of birth (C-2)", createCustomerCommand().dateOfBirth(null).build())), //
                arguments(named("blank address line (C-3)", createCustomerCommand().addressLine1(" ").build())), //
                arguments(named("blank city (C-3)", createCustomerCommand().city(" ").build())), //
                arguments(named("blank country (C-3)", createCustomerCommand().country(" ").build())), //
                arguments(named("invalid email (C-6)", createCustomerCommand().email("erika.example.org").build())), //
                arguments(named("postal code of four characters (C-7)", createCustomerCommand().postalCode("1234").build())), //
                arguments(named("born this year (C-8)", createCustomerCommand().dateOfBirth(WorkshopTime.today().withDayOfYear(1)).build())));
    }

    static Stream<Arguments> invalidUpdateCustomerCommands() {
        return Stream.of( //
                arguments(named("blank first name (C-1)", updateCustomerCommand().firstName(" ").build())), //
                arguments(named("blank last name (C-1)", updateCustomerCommand().lastName(" ").build())), //
                arguments(named("no date of birth (C-2)", updateCustomerCommand().dateOfBirth(null).build())), //
                arguments(named("born this year (C-8)", updateCustomerCommand().dateOfBirth(WorkshopTime.today().withDayOfYear(1)).build())), //
                arguments(named("born more than 100 years ago (C-8)", updateCustomerCommand().dateOfBirth(WorkshopTime.today().minusYears(101)).build())));
    }

    static Stream<Arguments> invalidChangeCustomerContactCommands() {
        return Stream.of( //
                arguments(named("blank email (C-1)", changeCustomerContactCommand().email(" ").build())), //
                arguments(named("invalid email (C-6)", changeCustomerContactCommand().email("max@").build())));
    }

    static Stream<Arguments> invalidChangeCustomerAddressCommands() {
        return Stream.of( //
                arguments(named("blank address line (C-3)", changeCustomerAddressCommand().addressLine1(" ").build())), //
                arguments(named("blank city (C-3)", changeCustomerAddressCommand().city(" ").build())), //
                arguments(named("blank country (C-3)", changeCustomerAddressCommand().country(" ").build())), //
                arguments(named("postal code of six characters (C-7)", changeCustomerAddressCommand().postalCode("710321").build())));
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getCustomers() {
        return this.mvc.get().uri("/api/v1/customers").exchange();
    }

    private MvcTestResult getCustomer(CustomerId customerId) {
        return this.mvc.get().uri("/api/v1/customers/{customerId}", customerId.getValue()).exchange();
    }

    // the commands have the fields of the request bodies; an id in the body is ignored, the path decides
    private MvcTestResult createCustomer(CreateCustomerCommand command) {
        return this.mvc.post().uri("/api/v1/customers") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(Json.write(command)) //
                .exchange();
    }

    private MvcTestResult updateCustomer(UpdateCustomerCommand command) {
        return this.mvc.put().uri("/api/v1/customers/{customerId}", command.id().getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(Json.write(command)) //
                .exchange();
    }

    private MvcTestResult changeCustomerContact(ChangeCustomerContactCommand command) {
        return this.mvc.put().uri("/api/v1/customers/{customerId}/contact", command.id().getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(Json.write(command)) //
                .exchange();
    }

    private MvcTestResult changeCustomerAddress(ChangeCustomerAddressCommand command) {
        return this.mvc.put().uri("/api/v1/customers/{customerId}/address", command.id().getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(Json.write(command)) //
                .exchange();
    }

    private MvcTestResult deleteCustomer(CustomerId customerId) {
        return this.mvc.delete().uri("/api/v1/customers/{customerId}", customerId.getValue()).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectCustomerNotFound(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(Resource.CUSTOMER.name());
    }

    private void expectNothingCreated() {
        verify(this.customerCreate, never()).process(any());
    }

    private void expectUpdated(UpdateCustomerCommand command) {
        verify(this.customerUpdate).process(command);
    }

    private void expectNothingUpdated() {
        verify(this.customerUpdate, never()).process(any());
    }

    private void expectContactChanged(ChangeCustomerContactCommand command) {
        verify(this.customerChangeContact).process(command);
    }

    private void expectContactNotChanged() {
        verify(this.customerChangeContact, never()).process(any());
    }

    private void expectAddressChanged(ChangeCustomerAddressCommand command) {
        verify(this.customerChangeAddress).process(command);
    }

    private void expectAddressNotChanged() {
        verify(this.customerChangeAddress, never()).process(any());
    }

    private void expectDeleted(CustomerId customerId) {
        verify(this.customerDelete).process(customerId);
    }

}
