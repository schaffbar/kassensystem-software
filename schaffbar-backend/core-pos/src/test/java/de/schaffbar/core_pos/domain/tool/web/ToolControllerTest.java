package de.schaffbar.core_pos.domain.tool.web;

import static de.schaffbar.core_pos.builder.CommandBuilder.createToolCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.setWlanRelaisCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.updateToolCommand;
import static de.schaffbar.core_pos.builder.ViewBuilder.toolView;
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
import java.util.Set;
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

import de.schaffbar.core_pos.builder.RandomValues;
import de.schaffbar.core_pos.domain.tool.ToolCommands.CreateToolCommand;
import de.schaffbar.core_pos.domain.tool.ToolCommands.SetWlanRelaisCommand;
import de.schaffbar.core_pos.domain.tool.ToolCommands.UpdateToolCommand;
import de.schaffbar.core_pos.domain.tool.ToolViews.ToolView;
import de.schaffbar.core_pos.domain.tool.WlanRelaisType;
import de.schaffbar.core_pos.read_facade.ToolReadFacade;
import de.schaffbar.core_pos.shared.exception.CustomerAlreadyInstructorException;
import de.schaffbar.core_pos.shared.exception.CustomerNotInstructorException;
import de.schaffbar.core_pos.shared.exception.InvalidRfidReaderTypeForToolException;
import de.schaffbar.core_pos.shared.exception.IpAddressAlreadyUsedException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.exception.RfidReaderAlreadyAssignedToToolException;
import de.schaffbar.core_pos.shared.exception.ToolInUseException;
import de.schaffbar.core_pos.shared.exception.ToolNameAlreadyUsedException;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.RfidReaderId;
import de.schaffbar.core_pos.shared.id.ToolId;
import de.schaffbar.core_pos.shared.util.StringToRfidReaderIdConverter;
import de.schaffbar.core_pos.shared.util.StringToToolIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.ToolAddInstructors;
import de.schaffbar.core_pos.use_case.ToolAssignRfidReader;
import de.schaffbar.core_pos.use_case.ToolClearRfidReader;
import de.schaffbar.core_pos.use_case.ToolClearWlanRelais;
import de.schaffbar.core_pos.use_case.ToolCreate;
import de.schaffbar.core_pos.use_case.ToolDelete;
import de.schaffbar.core_pos.use_case.ToolRemoveInstructors;
import de.schaffbar.core_pos.use_case.ToolSetWlanRelais;
import de.schaffbar.core_pos.use_case.ToolUpdate;

@ExtendWith(MockitoExtension.class)
class ToolControllerTest {

    @Mock
    private ToolReadFacade toolReadFacade;

    @Mock
    private ToolCreate toolCreate;

    @Mock
    private ToolUpdate toolUpdate;

    @Mock
    private ToolAssignRfidReader toolAssignRfidReader;

    @Mock
    private ToolClearRfidReader toolClearRfidReader;

    @Mock
    private ToolSetWlanRelais toolSetWlanRelais;

    @Mock
    private ToolClearWlanRelais toolClearWlanRelais;

    @Mock
    private ToolAddInstructors toolAddInstructors;

    @Mock
    private ToolRemoveInstructors toolRemoveInstructors;

    @Mock
    private ToolDelete toolDelete;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToToolIdConverter());
        conversionService.addConverter(new StringToRfidReaderIdConverter());

        ToolController controller = new ToolController(this.toolReadFacade, this.toolCreate, this.toolUpdate, this.toolAssignRfidReader,
                this.toolClearRfidReader, this.toolSetWlanRelais, this.toolClearWlanRelais, this.toolAddInstructors, this.toolRemoveInstructors,
                this.toolDelete);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getTools

    @Test
    void getTools_withoutFilter_returnsAll() {
        // given
        CustomerId instructorId = CustomerId.random();
        ToolView tool = toolView() //
                .rfidReaderId(RfidReaderId.random()) //
                .wlanRelaisType(WlanRelaisType.SHELLY_1) //
                .ipAddress(RandomValues.ipAddress()) //
                .instructors(Set.of(instructorId)) //
                .build();
        givenTools(tool);

        // when
        MvcTestResult result = getTools();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(tool.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].name").isEqualTo(tool.name());
        assertThat(result).bodyJson().extractingPath("$[0].description").isEqualTo(tool.description());
        assertThat(result).bodyJson().extractingPath("$[0].area").isEqualTo(tool.area().name());
        assertThat(result).bodyJson().extractingPath("$[0].certificationRequirement").isEqualTo(tool.certificationRequirement().name());
        assertThat(result).bodyJson().extractingPath("$[0].rfidReaderId").isEqualTo(tool.rfidReaderId().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].wlanRelaisType").isEqualTo(tool.wlanRelaisType().name());
        assertThat(result).bodyJson().extractingPath("$[0].ipAddress").isEqualTo(tool.ipAddress().getValue());
        assertThat(result).bodyJson().extractingPath("$[0].instructors[0]").isEqualTo(instructorId.getValue().toString());
    }

    @Test
    void getTools_withRfidReaderId_returnsAListWithTheToolOfTheSwitchBox() {
        // given
        ToolView tool = givenToolWithSwitchBox();

        // when
        MvcTestResult result = getTools(tool.rfidReaderId());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(tool.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].rfidReaderId").isEqualTo(tool.rfidReaderId().getValue().toString());
    }

    @Test
    void getTools_withRfidReaderIdOfNoTool_returnsAnEmptyList() {
        // given
        RfidReaderId rfidReaderId = givenRfidReaderWithoutTool();

        // when
        MvcTestResult result = getTools(rfidReaderId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(0);
    }

    // ------------------------------------------------------------------------
    // getTool

    @Test
    void getTool_returnsTheTool() {
        // given
        ToolView tool = givenTool();

        // when
        MvcTestResult result = getTool(tool.id());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(tool.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.name").isEqualTo(tool.name());
        assertThat(result).bodyJson().extractingPath("$.description").isEqualTo(tool.description());
        assertThat(result).bodyJson().extractingPath("$.area").isEqualTo(tool.area().name());
        assertThat(result).bodyJson().extractingPath("$.certificationRequirement").isEqualTo(tool.certificationRequirement().name());
        assertThat(result).bodyJson().extractingPath("$.instructors").asArray().hasSize(tool.instructors().size());
    }

    @Test
    void getTool_unknownId_is404() {
        // given
        ToolId unknown = givenUnknownTool();

        // when
        MvcTestResult result = getTool(unknown);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // createTool

    @Test
    void createTool_returns201WithTheLocation() {
        // given
        CreateToolCommand command = createToolCommand().build();
        ToolId toolId = givenCreatedTool(command);

        // when
        MvcTestResult result = createTool(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CREATED);
        assertThat(result).hasHeader("Location", "/api/v1/tools/" + toolId.getValue());
    }

    @Test
    void createTool_withTheNameOfAnotherTool_is409WithTheCode() {
        // given
        CreateToolCommand command = createToolCommand().build();
        givenNameUsedForCreate(command);

        // when
        MvcTestResult result = createTool(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ToolNameAlreadyUsedException.CODE);
    }

    @ParameterizedTest
    @MethodSource("invalidCreateToolCommands")
    void createTool_withAnInvalidValue_is400(CreateToolCommand command) {
        // when
        MvcTestResult result = createTool(command);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    // ------------------------------------------------------------------------
    // updateTool

    @Test
    void updateTool_passesTheCommandAndIs204() {
        // given
        UpdateToolCommand command = updateToolCommand().description("x".repeat(255)).build();

        // when
        MvcTestResult result = updateTool(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectUpdated(command);
    }

    @Test
    void updateTool_withTheNameOfAnotherTool_is409WithTheCode() {
        // given
        UpdateToolCommand command = updateToolCommand().build();
        givenNameUsedForUpdate(command);

        // when
        MvcTestResult result = updateTool(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ToolNameAlreadyUsedException.CODE);
    }

    @ParameterizedTest
    @MethodSource("invalidUpdateToolCommands")
    void updateTool_withAnInvalidValue_is400(UpdateToolCommand command) {
        // when
        MvcTestResult result = updateTool(command);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingUpdated();
    }

    @Test
    void updateTool_unknownId_is404() {
        // given
        UpdateToolCommand command = updateToolCommand().build();
        givenUpdateRejectedWith(command, ResourceNotFoundException.tool(command.id()));

        // when
        MvcTestResult result = updateTool(command);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // assignRfidReader

    @Test
    void assignRfidReader_is204() {
        // given
        ToolId toolId = ToolId.random();
        RfidReaderId rfidReaderId = RfidReaderId.random();

        // when
        MvcTestResult result = assignRfidReader(toolId, rfidReaderId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectRfidReaderAssigned(toolId, rfidReaderId);
    }

    @Test
    void assignRfidReader_ofAReaderThatIsNoSwitchBox_is409WithTheCode() {
        // given
        ToolId toolId = ToolId.random();
        RfidReaderId rfidReaderId = RfidReaderId.random();
        givenRejectedAssignment(toolId, rfidReaderId, new InvalidRfidReaderTypeForToolException(rfidReaderId));

        // when
        MvcTestResult result = assignRfidReader(toolId, rfidReaderId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(InvalidRfidReaderTypeForToolException.CODE);
    }

    @Test
    void assignRfidReader_ofTheSwitchBoxOfAnotherTool_is409WithTheCode() {
        // given
        ToolId toolId = ToolId.random();
        RfidReaderId rfidReaderId = RfidReaderId.random();
        givenRejectedAssignment(toolId, rfidReaderId, new RfidReaderAlreadyAssignedToToolException(rfidReaderId, ToolId.random()));

        // when
        MvcTestResult result = assignRfidReader(toolId, rfidReaderId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RfidReaderAlreadyAssignedToToolException.CODE);
    }

    @Test
    void assignRfidReader_unknownTool_is404() {
        // given
        ToolId unknown = ToolId.random();
        RfidReaderId rfidReaderId = RfidReaderId.random();
        givenRejectedAssignment(unknown, rfidReaderId, ResourceNotFoundException.tool(unknown));

        // when
        MvcTestResult result = assignRfidReader(unknown, rfidReaderId);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // clearRfidReader

    @Test
    void clearRfidReader_is204() {
        // given
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = clearRfidReader(toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectRfidReaderCleared(toolId);
    }

    @Test
    void clearRfidReader_ofAToolInUse_is409WithTheCode() {
        // given
        ToolId toolId = ToolId.random();
        givenClearRfidReaderRejectedWith(toolId, ToolInUseException.clearRfidReader(toolId));

        // when
        MvcTestResult result = clearRfidReader(toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ToolInUseException.CODE);
    }

    @Test
    void clearRfidReader_unknownTool_is404() {
        // given
        ToolId unknown = ToolId.random();
        givenClearRfidReaderRejectedWith(unknown, ResourceNotFoundException.tool(unknown));

        // when
        MvcTestResult result = clearRfidReader(unknown);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // setWlanRelais

    @Test
    void setWlanRelais_passesTheCommandAndIs204() {
        // given
        SetWlanRelaisCommand command = setWlanRelaisCommand().build();

        // when
        MvcTestResult result = setWlanRelais(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectWlanRelaisSet(command);
    }

    @Test
    void setWlanRelais_withTheIpAddressOfAnotherTool_is409WithTheCode() {
        // given
        SetWlanRelaisCommand command = setWlanRelaisCommand().build();
        givenIpAddressUsed(command);

        // when
        MvcTestResult result = setWlanRelais(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(IpAddressAlreadyUsedException.CODE);
    }

    @Test
    void setWlanRelais_withAnInvalidIpAddress_is400() {
        // given
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = setWlanRelais(toolId, "{\"wlanRelaisType\":\"SHELLY_1\",\"ipAddress\":\"192.168.1.256\"}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNoWlanRelaisSet();
    }

    @Test
    void setWlanRelais_withAnUnknownType_is400WithoutCode() {
        // given
        ToolId toolId = ToolId.random();

        // when – SHELLY_PRO was replaced by SHELLY_1_GEN3 (issue #30)
        MvcTestResult result = setWlanRelais(toolId, "{\"wlanRelaisType\":\"SHELLY_PRO\",\"ipAddress\":\"192.168.1.10\"}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(result).bodyJson().doesNotHavePath("$.code");
        expectNoWlanRelaisSet();
    }

    // T-5
    @Test
    void setWlanRelais_withoutIpAddress_is400() {
        // given
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = setWlanRelais(toolId, "{\"wlanRelaisType\":\"SHELLY_1\"}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNoWlanRelaisSet();
    }

    @Test
    void setWlanRelais_unknownTool_is404() {
        // given
        SetWlanRelaisCommand command = setWlanRelaisCommand().build();
        givenSetWlanRelaisRejectedWith(command, ResourceNotFoundException.tool(command.id()));

        // when
        MvcTestResult result = setWlanRelais(command);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // clearWlanRelais

    @Test
    void clearWlanRelais_is204() {
        // given
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = clearWlanRelais(toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectWlanRelaisCleared(toolId);
    }

    @Test
    void clearWlanRelais_unknownTool_is404() {
        // given
        ToolId unknown = ToolId.random();
        givenClearWlanRelaisRejectedWith(unknown, ResourceNotFoundException.tool(unknown));

        // when
        MvcTestResult result = clearWlanRelais(unknown);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // addInstructors

    @Test
    void addInstructors_passesTheIdsAndIs204() {
        // given
        ToolId toolId = ToolId.random();
        CustomerId instructorId = CustomerId.random();

        // when
        MvcTestResult result = addInstructors(toolId, instructorId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectInstructorsAdded(toolId, List.of(instructorId));
    }

    @Test
    void addInstructors_withAnInstructorOfTheTool_is409WithTheCode() {
        // given
        ToolId toolId = ToolId.random();
        CustomerId instructorId = givenInstructorOf(toolId);

        // when
        MvcTestResult result = addInstructors(toolId, instructorId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(CustomerAlreadyInstructorException.CODE);
    }

    @Test
    void addInstructors_withoutIds_is400() {
        // given
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = addInstructors(toolId, "{\"instructorIds\":[]}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNoInstructorsAdded();
    }

    @Test
    void addInstructors_unknownTool_is404() {
        // given
        ToolId unknown = ToolId.random();
        CustomerId instructorId = CustomerId.random();
        givenAddInstructorsRejectedWith(unknown, instructorId, ResourceNotFoundException.tool(unknown));

        // when
        MvcTestResult result = addInstructors(unknown, instructorId);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // removeInstructors

    @Test
    void removeInstructors_passesTheIdsAndIs204() {
        // given
        ToolId toolId = ToolId.random();
        CustomerId instructorId = CustomerId.random();

        // when
        MvcTestResult result = removeInstructors(toolId, instructorId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectInstructorsRemoved(toolId, List.of(instructorId));
    }

    @Test
    void removeInstructors_withSomebodyWhoIsNoInstructor_is409WithTheCode() {
        // given
        ToolId toolId = ToolId.random();
        CustomerId customerId = givenNoInstructorOf(toolId);

        // when
        MvcTestResult result = removeInstructors(toolId, customerId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(CustomerNotInstructorException.CODE);
    }

    @Test
    void removeInstructors_unknownTool_is404() {
        // given
        ToolId unknown = ToolId.random();
        CustomerId instructorId = CustomerId.random();
        givenRemoveInstructorsRejectedWith(unknown, instructorId, ResourceNotFoundException.tool(unknown));

        // when
        MvcTestResult result = removeInstructors(unknown, instructorId);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // deleteTool

    @Test
    void deleteTool_is204() {
        // given
        ToolId toolId = ToolId.random();

        // when
        MvcTestResult result = deleteTool(toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectDeleted(toolId);
    }

    @Test
    void deleteTool_ofAToolInUse_is409WithTheCode() {
        // given
        ToolId toolId = ToolId.random();
        givenDeleteRejectedWith(toolId, ToolInUseException.delete(toolId));

        // when
        MvcTestResult result = deleteTool(toolId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ToolInUseException.CODE);
    }

    @Test
    void deleteTool_unknownId_is404() {
        // given
        ToolId unknown = ToolId.random();
        givenDeleteRejectedWith(unknown, ResourceNotFoundException.tool(unknown));

        // when
        MvcTestResult result = deleteTool(unknown);

        // then
        expectToolNotFound(result);
    }

    // ------------------------------------------------------------------------
    // given

    private void givenTools(ToolView... tools) {
        when(this.toolReadFacade.getTools()).thenReturn(List.of(tools));
    }

    private ToolView givenTool() {
        ToolView tool = toolView().build();
        when(this.toolReadFacade.getTool(tool.id())).thenReturn(Optional.of(tool));

        return tool;
    }

    private ToolId givenUnknownTool() {
        ToolId unknown = ToolId.random();
        when(this.toolReadFacade.getTool(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private ToolView givenToolWithSwitchBox() {
        ToolView tool = toolView().rfidReaderId(RfidReaderId.random()).build();
        when(this.toolReadFacade.getTool(tool.rfidReaderId())).thenReturn(Optional.of(tool));

        return tool;
    }

    private RfidReaderId givenRfidReaderWithoutTool() {
        RfidReaderId rfidReaderId = RfidReaderId.random();
        when(this.toolReadFacade.getTool(rfidReaderId)).thenReturn(Optional.empty());

        return rfidReaderId;
    }

    private ToolId givenCreatedTool(CreateToolCommand command) {
        ToolId toolId = ToolId.random();
        when(this.toolCreate.process(command)).thenReturn(toolId);

        return toolId;
    }

    private void givenNameUsedForCreate(CreateToolCommand command) {
        when(this.toolCreate.process(command)).thenThrow(new ToolNameAlreadyUsedException(command.name(), ToolId.random()));
    }

    private void givenNameUsedForUpdate(UpdateToolCommand command) {
        doThrow(new ToolNameAlreadyUsedException(command.name(), ToolId.random())).when(this.toolUpdate).process(command);
    }

    private void givenRejectedAssignment(ToolId toolId, RfidReaderId rfidReaderId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolAssignRfidReader).process(toolId, rfidReaderId);
    }

    private void givenIpAddressUsed(SetWlanRelaisCommand command) {
        doThrow(new IpAddressAlreadyUsedException(command.ipAddress(), ToolId.random())).when(this.toolSetWlanRelais).process(command);
    }

    private void givenUpdateRejectedWith(UpdateToolCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.toolUpdate).process(command);
    }

    private void givenClearRfidReaderRejectedWith(ToolId toolId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolClearRfidReader).process(toolId);
    }

    private void givenSetWlanRelaisRejectedWith(SetWlanRelaisCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.toolSetWlanRelais).process(command);
    }

    private void givenClearWlanRelaisRejectedWith(ToolId toolId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolClearWlanRelais).process(toolId);
    }

    private void givenAddInstructorsRejectedWith(ToolId toolId, CustomerId instructorId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolAddInstructors).process(toolId, List.of(instructorId));
    }

    private void givenRemoveInstructorsRejectedWith(ToolId toolId, CustomerId instructorId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolRemoveInstructors).process(toolId, List.of(instructorId));
    }

    private void givenDeleteRejectedWith(ToolId toolId, RuntimeException rejection) {
        doThrow(rejection).when(this.toolDelete).process(toolId);
    }

    // T-1, T-10 and the length of the description – each format rule of the request body once
    static Stream<Arguments> invalidCreateToolCommands() {
        return Stream.of( //
                arguments(named("blank name (T-1)", createToolCommand().name(" ").build())), //
                arguments(named("description of 256 characters", createToolCommand().description("x".repeat(256)).build())), //
                arguments(named("no area (T-10)", createToolCommand().area(null).build())), //
                arguments(named("no certification requirement (T-10)", createToolCommand().certificationRequirement(null).build())));
    }

    static Stream<Arguments> invalidUpdateToolCommands() {
        return Stream.of( //
                arguments(named("blank name (T-1)", updateToolCommand().name(" ").build())), //
                arguments(named("description of 256 characters", updateToolCommand().description("x".repeat(256)).build())), //
                arguments(named("no area (T-10)", updateToolCommand().area(null).build())), //
                arguments(named("no certification requirement (T-10)", updateToolCommand().certificationRequirement(null).build())));
    }

    private CustomerId givenInstructorOf(ToolId toolId) {
        CustomerId instructorId = CustomerId.random();
        doThrow(new CustomerAlreadyInstructorException(instructorId, toolId)).when(this.toolAddInstructors).process(toolId, List.of(instructorId));

        return instructorId;
    }

    private CustomerId givenNoInstructorOf(ToolId toolId) {
        CustomerId customerId = CustomerId.random();
        doThrow(new CustomerNotInstructorException(customerId, toolId)).when(this.toolRemoveInstructors).process(toolId, List.of(customerId));

        return customerId;
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getTools() {
        return this.mvc.get().uri("/api/v1/tools").exchange();
    }

    private MvcTestResult getTools(RfidReaderId rfidReaderId) {
        return this.mvc.get().uri("/api/v1/tools").param("rfidReaderId", rfidReaderId.getValue().toString()).exchange();
    }

    private MvcTestResult getTool(ToolId toolId) {
        return this.mvc.get().uri("/api/v1/tools/{toolId}", toolId.getValue()).exchange();
    }

    // the commands have the fields of the request bodies; an id in the body is ignored, the path decides
    private MvcTestResult createTool(CreateToolCommand command) {
        return this.mvc.post().uri("/api/v1/tools") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(Json.write(command)) //
                .exchange();
    }

    private MvcTestResult updateTool(UpdateToolCommand command) {
        return this.mvc.put().uri("/api/v1/tools/{toolId}", command.id().getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(Json.write(command)) //
                .exchange();
    }

    private MvcTestResult assignRfidReader(ToolId toolId, RfidReaderId rfidReaderId) {
        return this.mvc.put().uri("/api/v1/tools/{toolId}/rfid-reader/{rfidReaderId}", toolId.getValue(), rfidReaderId.getValue()).exchange();
    }

    private MvcTestResult clearRfidReader(ToolId toolId) {
        return this.mvc.delete().uri("/api/v1/tools/{toolId}/rfid-reader", toolId.getValue()).exchange();
    }

    private MvcTestResult setWlanRelais(SetWlanRelaisCommand command) {
        return setWlanRelais(command.id(), Json.write(command));
    }

    private MvcTestResult setWlanRelais(ToolId toolId, String body) {
        return this.mvc.put().uri("/api/v1/tools/{toolId}/wlan-relais", toolId.getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult clearWlanRelais(ToolId toolId) {
        return this.mvc.delete().uri("/api/v1/tools/{toolId}/wlan-relais", toolId.getValue()).exchange();
    }

    private MvcTestResult addInstructors(ToolId toolId, CustomerId instructorId) {
        return addInstructors(toolId, instructorsBody(instructorId));
    }

    private MvcTestResult addInstructors(ToolId toolId, String body) {
        return this.mvc.post().uri("/api/v1/tools/{toolId}/instructors", toolId.getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult removeInstructors(ToolId toolId, CustomerId instructorId) {
        return this.mvc.delete().uri("/api/v1/tools/{toolId}/instructors", toolId.getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(instructorsBody(instructorId)) //
                .exchange();
    }

    private MvcTestResult deleteTool(ToolId toolId) {
        return this.mvc.delete().uri("/api/v1/tools/{toolId}", toolId.getValue()).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectToolNotFound(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(Resource.TOOL.name());
    }

    private void expectNothingCreated() {
        verify(this.toolCreate, never()).process(any());
    }

    private void expectUpdated(UpdateToolCommand command) {
        verify(this.toolUpdate).process(command);
    }

    private void expectNothingUpdated() {
        verify(this.toolUpdate, never()).process(any());
    }

    private void expectRfidReaderAssigned(ToolId toolId, RfidReaderId rfidReaderId) {
        verify(this.toolAssignRfidReader).process(toolId, rfidReaderId);
    }

    private void expectRfidReaderCleared(ToolId toolId) {
        verify(this.toolClearRfidReader).process(toolId);
    }

    private void expectWlanRelaisSet(SetWlanRelaisCommand command) {
        verify(this.toolSetWlanRelais).process(command);
    }

    private void expectNoWlanRelaisSet() {
        verify(this.toolSetWlanRelais, never()).process(any());
    }

    private void expectWlanRelaisCleared(ToolId toolId) {
        verify(this.toolClearWlanRelais).process(toolId);
    }

    private void expectInstructorsAdded(ToolId toolId, List<CustomerId> instructorIds) {
        verify(this.toolAddInstructors).process(toolId, instructorIds);
    }

    private void expectNoInstructorsAdded() {
        verify(this.toolAddInstructors, never()).process(any(), any());
    }

    private void expectInstructorsRemoved(ToolId toolId, List<CustomerId> instructorIds) {
        verify(this.toolRemoveInstructors).process(toolId, instructorIds);
    }

    private void expectDeleted(ToolId toolId) {
        verify(this.toolDelete).process(toolId);
    }

    // ------------------------------------------------------------------------
    // helper

    private String instructorsBody(CustomerId instructorId) {
        return "{\"instructorIds\":[\"" + instructorId.getValue() + "\"]}";
    }

}
