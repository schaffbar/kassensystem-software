package de.schaffbar.core_pos.use_case;

import static de.schaffbar.core_pos.builder.CommandBuilder.createToolCertificationCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.createToolCertificationsCommand;
import static de.schaffbar.core_pos.builder.ViewBuilder.customerView;
import static de.schaffbar.core_pos.builder.ViewBuilder.toolView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import de.schaffbar.core_pos.domain.customer.CustomerService;
import de.schaffbar.core_pos.domain.tool.ToolService;
import de.schaffbar.core_pos.domain.tool.ToolViews.ToolView;
import de.schaffbar.core_pos.domain.tool_certification.ToolCertificationCommands.CreateToolCertificationsCommand;
import de.schaffbar.core_pos.domain.tool_certification.ToolCertificationService;
import de.schaffbar.core_pos.shared.exception.CustomerIsInstructorException;
import de.schaffbar.core_pos.shared.exception.CustomerNotInstructorException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.ToolId;
import de.schaffbar.core_pos.shared.time.WorkshopTime;

@ExtendWith(MockitoExtension.class)
class ToolCertificationCreateTest {

    @Mock
    private ToolCertificationService toolCertificationService;

    @Mock
    private CustomerService customerService;

    @Mock
    private ToolService toolService;

    @InjectMocks
    private ToolCertificationCreate toolCertificationCreate;

    // one date for the whole batch (TC-6)
    @Test
    void certifiesEveryCustomerOnTheGivenDay() {
        // given
        CustomerId instructorId = CustomerId.random();
        ToolView tool = givenToolWithInstructors(instructorId);
        CustomerId customerId = givenCustomer();
        CustomerId otherCustomerId = givenCustomer();
        CreateToolCertificationsCommand command = createToolCertificationsCommand() //
                .customerIds(List.of(customerId, otherCustomerId)) //
                .toolId(tool.id()) //
                .certifiedBy(instructorId) //
                .certifiedOn(WorkshopTime.today().minusDays(7)) //
                .build();

        // when
        this.toolCertificationCreate.process(command);

        // then
        expectCertifiedInOrder(command);
    }

    @Test
    void rejectsAnUnknownTool() {
        // given
        ToolId unknown = givenUnknownTool();
        CreateToolCertificationsCommand command = createToolCertificationsCommand().toolId(unknown).build();

        // when
        Throwable thrown = catchThrowable(() -> this.toolCertificationCreate.process(command));

        // then
        assertThat(thrown) //
                .isInstanceOf(ResourceNotFoundException.class) //
                .hasFieldOrPropertyWithValue("resource", Resource.TOOL);
        expectNothingCreated();
    }

    @Test
    void rejectsACertifierWhoIsNoInstructorOfTheTool() {
        // given
        ToolView tool = givenToolWithInstructors(CustomerId.random());
        CustomerId customerId = givenCustomer();
        CreateToolCertificationsCommand command = createToolCertificationsCommand() //
                .customerIds(List.of(customerId)) //
                .toolId(tool.id()) //
                .certifiedBy(CustomerId.random()) //
                .build();

        // when
        Throwable thrown = catchThrowable(() -> this.toolCertificationCreate.process(command));

        // then
        assertThat(thrown) //
                .isInstanceOf(CustomerNotInstructorException.class) //
                .hasFieldOrPropertyWithValue("code", CustomerNotInstructorException.CODE);
        expectNothingCreated();
    }

    @Test
    void rejectsAnUnknownCustomerAndCertifiesNobody() {
        // given
        CustomerId instructorId = CustomerId.random();
        ToolView tool = givenToolWithInstructors(instructorId);
        CustomerId customerId = givenCustomer();
        CustomerId unknown = givenUnknownCustomer();
        CreateToolCertificationsCommand command = createToolCertificationsCommand() //
                .customerIds(List.of(customerId, unknown)) //
                .toolId(tool.id()) //
                .certifiedBy(instructorId) //
                .build();

        // when
        Throwable thrown = catchThrowable(() -> this.toolCertificationCreate.process(command));

        // then
        assertThat(thrown) //
                .isInstanceOf(ResourceNotFoundException.class) //
                .hasFieldOrPropertyWithValue("resource", Resource.CUSTOMER);
        expectNothingCreated();
    }

    // the customers of the batch are looked up before any rule – an unknown one is a 404, also from a certifier who is no
    // instructor
    @Test
    void rejectsAnUnknownCustomerBeforeTheCertifier() {
        // given
        ToolView tool = givenToolWithInstructors(CustomerId.random());
        CustomerId unknown = givenUnknownCustomer();
        CreateToolCertificationsCommand command = createToolCertificationsCommand() //
                .customerIds(List.of(unknown)) //
                .toolId(tool.id()) //
                .certifiedBy(CustomerId.random()) //
                .build();

        // when
        Throwable thrown = catchThrowable(() -> this.toolCertificationCreate.process(command));

        // then
        assertThat(thrown) //
                .isInstanceOf(ResourceNotFoundException.class) //
                .hasFieldOrPropertyWithValue("resource", Resource.CUSTOMER);
        expectNothingCreated();
    }

    @Test
    void rejectsAnInstructorOfTheToolAndCertifiesNobody() {
        // given
        CustomerId instructorId = CustomerId.random();
        CustomerId otherInstructorId = givenCustomer();
        ToolView tool = givenToolWithInstructors(instructorId, otherInstructorId);
        CustomerId customerId = givenCustomer();
        CreateToolCertificationsCommand command = createToolCertificationsCommand() //
                .customerIds(List.of(customerId, otherInstructorId)) //
                .toolId(tool.id()) //
                .certifiedBy(instructorId) //
                .build();

        // when
        Throwable thrown = catchThrowable(() -> this.toolCertificationCreate.process(command));

        // then
        assertThat(thrown) //
                .isInstanceOf(CustomerIsInstructorException.class) //
                .hasFieldOrPropertyWithValue("code", CustomerIsInstructorException.CODE);
        expectNothingCreated();
    }

    // ------------------------------------------------------------------------
    // given

    private ToolView givenToolWithInstructors(CustomerId... instructorIds) {
        ToolView tool = toolView().instructors(Set.of(instructorIds)).build();
        when(this.toolService.getTool(tool.id())).thenReturn(Optional.of(tool));

        return tool;
    }

    private ToolId givenUnknownTool() {
        ToolId unknown = ToolId.random();
        when(this.toolService.getTool(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private CustomerId givenCustomer() {
        CustomerId customerId = CustomerId.random();
        when(this.customerService.getCustomer(customerId)).thenReturn(Optional.of(customerView(customerId).build()));

        return customerId;
    }

    private CustomerId givenUnknownCustomer() {
        CustomerId unknown = CustomerId.random();
        when(this.customerService.getCustomer(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    // ------------------------------------------------------------------------
    // then

    // one command per customer, in the order of the batch, each with the tool, the instructor and the day of the batch
    private void expectCertifiedInOrder(CreateToolCertificationsCommand command) {
        InOrder order = inOrder(this.toolCertificationService);
        for (CustomerId customerId : command.customerIds()) {
            order.verify(this.toolCertificationService).createToolCertification(createToolCertificationCommand() //
                    .customerId(customerId) //
                    .toolId(command.toolId()) //
                    .certifiedBy(command.certifiedBy()) //
                    .certifiedOn(command.certifiedOn()) //
                    .build());
        }
    }

    private void expectNothingCreated() {
        verifyNoInteractions(this.toolCertificationService);
    }

}
