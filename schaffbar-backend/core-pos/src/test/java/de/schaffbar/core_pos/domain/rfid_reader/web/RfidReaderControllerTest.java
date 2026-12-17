package de.schaffbar.core_pos.domain.rfid_reader.web;

import static de.schaffbar.core_pos.builder.CommandBuilder.changeRfidReaderTypeCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.updateRfidReaderCommand;
import static de.schaffbar.core_pos.builder.ViewBuilder.rfidReaderView;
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
import de.schaffbar.core_pos.domain.rfid_reader.RfidReaderCommands.ChangeRfidReaderTypeCommand;
import de.schaffbar.core_pos.domain.rfid_reader.RfidReaderCommands.UpdateRfidReaderCommand;
import de.schaffbar.core_pos.domain.rfid_reader.RfidReaderViews.RfidReaderView;
import de.schaffbar.core_pos.read_facade.RfidReaderReadFacade;
import de.schaffbar.core_pos.shared.exception.MacAddressAlreadyUsedException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.exception.RfidReaderHasToolAssignedException;
import de.schaffbar.core_pos.shared.exception.RfidReaderNameAlreadyUsedException;
import de.schaffbar.core_pos.shared.id.MacAddress;
import de.schaffbar.core_pos.shared.id.RfidReaderId;
import de.schaffbar.core_pos.shared.util.StringToMacAddressConverter;
import de.schaffbar.core_pos.shared.util.StringToRfidReaderIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.RfidReaderChangeType;
import de.schaffbar.core_pos.use_case.RfidReaderCreate;
import de.schaffbar.core_pos.use_case.RfidReaderDelete;
import de.schaffbar.core_pos.use_case.RfidReaderUpdate;

@ExtendWith(MockitoExtension.class)
class RfidReaderControllerTest {

    @Mock
    private RfidReaderReadFacade rfidReaderReadFacade;

    @Mock
    private RfidReaderCreate rfidReaderCreate;

    @Mock
    private RfidReaderUpdate rfidReaderUpdate;

    @Mock
    private RfidReaderDelete rfidReaderDelete;

    @Mock
    private RfidReaderChangeType rfidReaderChangeType;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToRfidReaderIdConverter());
        conversionService.addConverter(new StringToMacAddressConverter());

        RfidReaderController controller = new RfidReaderController(this.rfidReaderReadFacade, this.rfidReaderCreate, this.rfidReaderUpdate,
                this.rfidReaderDelete, this.rfidReaderChangeType);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getRfidReaders

    @Test
    void getRfidReaders_withoutFilter_returnsAll() {
        // given
        RfidReaderView rfidReader = rfidReaderView().build();
        givenReaders(rfidReader);

        // when
        MvcTestResult result = getRfidReaders();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(rfidReader.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].macAddress").isEqualTo(rfidReader.macAddress().getValue());
        assertThat(result).bodyJson().extractingPath("$[0].type").isEqualTo(rfidReader.type().name());
        assertThat(result).bodyJson().extractingPath("$[0].name").isEqualTo(rfidReader.name());
        assertThat(result).bodyJson().extractingPath("$[0].socketName").isEqualTo(rfidReader.socketName());
        assertThat(result).bodyJson().extractingPath("$[0].createdAt").isEqualTo(rfidReader.createdAt().toString());
    }

    @Test
    void getRfidReaders_withMacAddress_returnsAListWithTheReader() {
        // given
        MacAddress macAddress = RandomValues.macAddress();
        givenReaderWith(macAddress);

        // when
        MvcTestResult result = getRfidReaders(macAddress.getValue());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(1);
        assertThat(result).bodyJson().extractingPath("$[0].macAddress").isEqualTo(macAddress.getValue());
    }

    @Test
    void getRfidReaders_withUnknownMacAddress_returnsAnEmptyList() {
        // given
        MacAddress macAddress = RandomValues.macAddress();
        givenNoReaderWith(macAddress);

        // when
        MvcTestResult result = getRfidReaders(macAddress.getValue());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(0);
    }

    @Test
    void getRfidReaders_withInvalidMacAddress_is400() {
        // when
        MvcTestResult result = getRfidReaders("34CDB0D3A930");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
    }

    // ------------------------------------------------------------------------
    // getRfidReader

    @Test
    void getRfidReader_returnsTheReader() {
        // given
        RfidReaderView rfidReader = givenReader();

        // when
        MvcTestResult result = getRfidReader(rfidReader.id());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(rfidReader.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.macAddress").isEqualTo(rfidReader.macAddress().getValue());
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo(rfidReader.type().name());
        assertThat(result).bodyJson().extractingPath("$.name").isEqualTo(rfidReader.name());
        assertThat(result).bodyJson().extractingPath("$.socketName").isEqualTo(rfidReader.socketName());
        assertThat(result).bodyJson().extractingPath("$.createdAt").isEqualTo(rfidReader.createdAt().toString());
    }

    @Test
    void getRfidReader_unknownId_is404() {
        // given
        RfidReaderId unknown = givenUnknownReader();

        // when
        MvcTestResult result = getRfidReader(unknown);

        // then
        expectRfidReaderNotFound(result);
    }

    // ------------------------------------------------------------------------
    // createRfidReader

    @Test
    void createRfidReader_returns201WithTheLocation() {
        // given
        MacAddress macAddress = RandomValues.macAddress();
        RfidReaderId rfidReaderId = givenCreatedReader(macAddress);

        // when
        MvcTestResult result = createRfidReader(macAddress);

        // then
        assertThat(result).hasStatus(HttpStatus.CREATED);
        assertThat(result).hasHeader("Location", "/api/v1/rfid-readers/" + rfidReaderId.getValue());
    }

    @Test
    void createRfidReader_withAUsedMacAddress_is409WithTheCode() {
        // given
        MacAddress macAddress = RandomValues.macAddress();
        givenCreateRejectedWith(macAddress, new MacAddressAlreadyUsedException(macAddress, RfidReaderId.random()));

        // when
        MvcTestResult result = createRfidReader(macAddress);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(MacAddressAlreadyUsedException.CODE);
    }

    @Test
    void createRfidReader_withoutMacAddress_is400() {
        // when
        MvcTestResult result = createRfidReader("{}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    @Test
    void createRfidReader_withInvalidMacAddress_is400() {
        // when
        MvcTestResult result = createRfidReader("{\"macAddress\":\"34-CD-B0-D3-A9-30\"}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    // ------------------------------------------------------------------------
    // updateRfidReader

    @Test
    void updateRfidReader_passesTheCommandAndIs204() {
        // given
        UpdateRfidReaderCommand command = updateRfidReaderCommand().build();

        // when
        MvcTestResult result = updateRfidReader(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectUpdated(command);
    }

    @Test
    void updateRfidReader_unknownId_is404() {
        // given
        UpdateRfidReaderCommand command = updateRfidReaderCommand().build();
        givenUpdateRejectedWith(command, ResourceNotFoundException.rfidReader(command.id()));

        // when
        MvcTestResult result = updateRfidReader(command);

        // then
        expectRfidReaderNotFound(result);
    }

    @Test
    void updateRfidReader_withTheNameOfAnotherReader_is409WithTheCode() {
        // given
        UpdateRfidReaderCommand command = updateRfidReaderCommand().build();
        givenUpdateRejectedWith(command, new RfidReaderNameAlreadyUsedException(command.name(), RfidReaderId.random()));

        // when
        MvcTestResult result = updateRfidReader(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RfidReaderNameAlreadyUsedException.CODE);
    }

    // ------------------------------------------------------------------------
    // changeRfidReaderType

    @Test
    void changeRfidReaderType_passesTheCommandAndIs204() {
        // given
        ChangeRfidReaderTypeCommand command = changeRfidReaderTypeCommand().build();

        // when
        MvcTestResult result = changeRfidReaderType(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectTypeChanged(command);
    }

    @Test
    void changeRfidReaderType_withUnknownType_is400() {
        // given
        RfidReaderId rfidReaderId = RfidReaderId.random();

        // when
        MvcTestResult result = changeRfidReaderType(rfidReaderId, "{\"type\":\"COFFEE_MACHINE\"}");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectTypeNotChanged();
    }

    @Test
    void changeRfidReaderType_ofASwitchBoxWithTool_is409WithTheCode() {
        // given
        ChangeRfidReaderTypeCommand command = changeRfidReaderTypeCommand().build();
        givenChangeTypeRejectedWith(command, RfidReaderHasToolAssignedException.changeType(command.id()));

        // when
        MvcTestResult result = changeRfidReaderType(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RfidReaderHasToolAssignedException.CODE);
    }

    @Test
    void changeRfidReaderType_unknownId_is404() {
        // given
        ChangeRfidReaderTypeCommand command = changeRfidReaderTypeCommand().build();
        givenChangeTypeRejectedWith(command, ResourceNotFoundException.rfidReader(command.id()));

        // when
        MvcTestResult result = changeRfidReaderType(command);

        // then
        expectRfidReaderNotFound(result);
    }

    // ------------------------------------------------------------------------
    // deleteRfidReader

    @Test
    void deleteRfidReader_is204() {
        // given
        RfidReaderId rfidReaderId = RfidReaderId.random();

        // when
        MvcTestResult result = deleteRfidReader(rfidReaderId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectDeleted(rfidReaderId);
    }

    @Test
    void deleteRfidReader_withTool_is409WithTheCode() {
        // given
        RfidReaderId rfidReaderId = RfidReaderId.random();
        givenDeleteRejectedWith(rfidReaderId, RfidReaderHasToolAssignedException.delete(rfidReaderId));

        // when
        MvcTestResult result = deleteRfidReader(rfidReaderId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(RfidReaderHasToolAssignedException.CODE);
    }

    @Test
    void deleteRfidReader_unknownId_is404() {
        // given
        RfidReaderId unknown = RfidReaderId.random();
        givenDeleteRejectedWith(unknown, ResourceNotFoundException.rfidReader(unknown));

        // when
        MvcTestResult result = deleteRfidReader(unknown);

        // then
        expectRfidReaderNotFound(result);
    }

    // ------------------------------------------------------------------------
    // given

    private void givenReaders(RfidReaderView... rfidReaders) {
        when(this.rfidReaderReadFacade.getRfidReaders()).thenReturn(List.of(rfidReaders));
    }

    private void givenReaderWith(MacAddress macAddress) {
        RfidReaderView rfidReader = rfidReaderView().macAddress(macAddress).build();
        when(this.rfidReaderReadFacade.getRfidReader(macAddress)).thenReturn(Optional.of(rfidReader));
    }

    private void givenNoReaderWith(MacAddress macAddress) {
        when(this.rfidReaderReadFacade.getRfidReader(macAddress)).thenReturn(Optional.empty());
    }

    private RfidReaderView givenReader() {
        RfidReaderView rfidReader = rfidReaderView().build();
        when(this.rfidReaderReadFacade.getRfidReader(rfidReader.id())).thenReturn(Optional.of(rfidReader));

        return rfidReader;
    }

    private RfidReaderId givenUnknownReader() {
        RfidReaderId unknown = RfidReaderId.random();
        when(this.rfidReaderReadFacade.getRfidReader(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private RfidReaderId givenCreatedReader(MacAddress macAddress) {
        RfidReaderId rfidReaderId = RfidReaderId.random();
        when(this.rfidReaderCreate.process(macAddress)).thenReturn(rfidReaderId);

        return rfidReaderId;
    }

    private void givenCreateRejectedWith(MacAddress macAddress, RuntimeException rejection) {
        when(this.rfidReaderCreate.process(macAddress)).thenThrow(rejection);
    }

    private void givenUpdateRejectedWith(UpdateRfidReaderCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.rfidReaderUpdate).process(command);
    }

    private void givenChangeTypeRejectedWith(ChangeRfidReaderTypeCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.rfidReaderChangeType).process(command);
    }

    private void givenDeleteRejectedWith(RfidReaderId rfidReaderId, RuntimeException rejection) {
        doThrow(rejection).when(this.rfidReaderDelete).process(rfidReaderId);
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getRfidReaders() {
        return this.mvc.get().uri("/api/v1/rfid-readers").exchange();
    }

    private MvcTestResult getRfidReaders(String macAddress) {
        return this.mvc.get().uri("/api/v1/rfid-readers").param("macAddress", macAddress).exchange();
    }

    private MvcTestResult getRfidReader(RfidReaderId rfidReaderId) {
        return this.mvc.get().uri("/api/v1/rfid-readers/{rfidReaderId}", rfidReaderId.getValue()).exchange();
    }

    private MvcTestResult createRfidReader(MacAddress macAddress) {
        return createRfidReader("{\"macAddress\":\"" + macAddress.getValue() + "\"}");
    }

    private MvcTestResult createRfidReader(String body) {
        return this.mvc.post().uri("/api/v1/rfid-readers") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult updateRfidReader(UpdateRfidReaderCommand command) {
        return this.mvc.put().uri("/api/v1/rfid-readers/{rfidReaderId}", command.id().getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(Json.write(command)) //
                .exchange();
    }

    private MvcTestResult changeRfidReaderType(ChangeRfidReaderTypeCommand command) {
        return changeRfidReaderType(command.id(), Json.write(command));
    }

    private MvcTestResult changeRfidReaderType(RfidReaderId rfidReaderId, String body) {
        return this.mvc.patch().uri("/api/v1/rfid-readers/{rfidReaderId}/type", rfidReaderId.getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult deleteRfidReader(RfidReaderId rfidReaderId) {
        return this.mvc.delete().uri("/api/v1/rfid-readers/{rfidReaderId}", rfidReaderId.getValue()).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectRfidReaderNotFound(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(Resource.RFID_READER.name());
    }

    private void expectNothingCreated() {
        verify(this.rfidReaderCreate, never()).process(any());
    }

    private void expectUpdated(UpdateRfidReaderCommand command) {
        verify(this.rfidReaderUpdate).process(command);
    }

    private void expectTypeChanged(ChangeRfidReaderTypeCommand command) {
        verify(this.rfidReaderChangeType).process(command);
    }

    private void expectTypeNotChanged() {
        verify(this.rfidReaderChangeType, never()).process(any());
    }

    private void expectDeleted(RfidReaderId rfidReaderId) {
        verify(this.rfidReaderDelete).process(rfidReaderId);
    }

}
