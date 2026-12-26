package de.schaffbar.core_pos.domain.wifi_relay.web;

import static de.schaffbar.core_pos.builder.CommandBuilder.createWifiRelayCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.updateWifiRelayCommand;
import static de.schaffbar.core_pos.builder.ViewBuilder.wifiRelayConnectionTestView;
import static de.schaffbar.core_pos.builder.ViewBuilder.wifiRelayStateView;
import static de.schaffbar.core_pos.builder.ViewBuilder.wifiRelayView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.format.support.DefaultFormattingConversionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.CreateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.UpdateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayState;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;
import de.schaffbar.core_pos.read_facade.WifiRelayReadFacade;
import de.schaffbar.core_pos.read_facade.WifiRelayStateViews.WifiRelayConnectionTestView;
import de.schaffbar.core_pos.read_facade.WifiRelayStateViews.WifiRelayStateView;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.exception.WifiRelayIpAddressAlreadyUsedException;
import de.schaffbar.core_pos.shared.exception.WifiRelayNotSwitchedOffException;
import de.schaffbar.core_pos.shared.id.WifiRelayId;
import de.schaffbar.core_pos.shared.util.StringToWifiRelayIdConverter;
import de.schaffbar.core_pos.shared.web.ApiExceptionHandler;
import de.schaffbar.core_pos.shared.web.ApiResponseValidationAdvice;
import de.schaffbar.core_pos.support.Json;
import de.schaffbar.core_pos.use_case.WifiRelayCreate;
import de.schaffbar.core_pos.use_case.WifiRelayDelete;
import de.schaffbar.core_pos.use_case.WifiRelaySwitchOff;
import de.schaffbar.core_pos.use_case.WifiRelayUpdate;

@ExtendWith(MockitoExtension.class)
class WifiRelayControllerTest {

    @Mock
    private WifiRelayReadFacade wifiRelayReadFacade;

    @Mock
    private WifiRelayCreate wifiRelayCreate;

    @Mock
    private WifiRelayUpdate wifiRelayUpdate;

    @Mock
    private WifiRelaySwitchOff wifiRelaySwitchOff;

    @Mock
    private WifiRelayDelete wifiRelayDelete;

    private MockMvcTester mvc;

    @BeforeEach
    void setUp() {
        DefaultFormattingConversionService conversionService = new DefaultFormattingConversionService();
        conversionService.addConverter(new StringToWifiRelayIdConverter());

        WifiRelayController controller = new WifiRelayController(this.wifiRelayReadFacade, this.wifiRelayCreate, this.wifiRelayUpdate, this.wifiRelaySwitchOff,
                this.wifiRelayDelete);

        this.mvc = MockMvcTester.create(MockMvcBuilders.standaloneSetup(controller) //
                .setConversionService(conversionService) //
                .setMessageConverters(Json.messageConverter()) //
                .setControllerAdvice(new ApiExceptionHandler(), new ApiResponseValidationAdvice(Validation.buildDefaultValidatorFactory().getValidator())) //
                .build());
    }

    // ------------------------------------------------------------------------
    // getWifiRelays

    @Test
    void getWifiRelays_returnsAll() {
        // given
        WifiRelayView wifiRelay = wifiRelayView().build();
        WifiRelayView withoutSocketName = wifiRelayView().socketName(null).build();
        givenRelays(wifiRelay, withoutSocketName);

        // when
        MvcTestResult result = getWifiRelays();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(2);
        assertThat(result).bodyJson().extractingPath("$[0].id").isEqualTo(wifiRelay.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$[0].type").isEqualTo(wifiRelay.type().name());
        assertThat(result).bodyJson().extractingPath("$[0].ipAddress").isEqualTo(wifiRelay.ipAddress().getValue());
        assertThat(result).bodyJson().extractingPath("$[0].socketName").isEqualTo(wifiRelay.socketName());
        assertThat(result).bodyJson().extractingPath("$[0].createdAt").isEqualTo(wifiRelay.createdAt().toString());
        assertThat(result).bodyJson().extractingPath("$[1].socketName").isNull();
    }

    @Test
    void getWifiRelays_withoutRelays_returnsAnEmptyList() {
        // given
        givenRelays();

        // when
        MvcTestResult result = getWifiRelays();

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$").asArray().hasSize(0);
    }

    // ------------------------------------------------------------------------
    // getWifiRelay

    @Test
    void getWifiRelay_returnsTheRelay() {
        // given
        WifiRelayView wifiRelay = givenRelay();

        // when
        MvcTestResult result = getWifiRelay(wifiRelay.id());

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(wifiRelay.id().getValue().toString());
        assertThat(result).bodyJson().extractingPath("$.type").isEqualTo(wifiRelay.type().name());
        assertThat(result).bodyJson().extractingPath("$.ipAddress").isEqualTo(wifiRelay.ipAddress().getValue());
        assertThat(result).bodyJson().extractingPath("$.socketName").isEqualTo(wifiRelay.socketName());
        assertThat(result).bodyJson().extractingPath("$.createdAt").isEqualTo(wifiRelay.createdAt().toString());
    }

    @Test
    void getWifiRelay_unknownId_is404() {
        // given
        WifiRelayId unknown = givenUnknownRelay();

        // when
        MvcTestResult result = getWifiRelay(unknown);

        // then
        expectWifiRelayNotFound(result);
    }

    @Test
    void getWifiRelay_withInvalidId_is400() {
        // when
        MvcTestResult result = getWifiRelay("not-a-uuid");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
    }

    // ------------------------------------------------------------------------
    // getWifiRelayState

    @ParameterizedTest
    @EnumSource(WifiRelayState.class)
    void getWifiRelayState_returnsTheStateAndWhenItWasAsked(WifiRelayState state) {
        // given
        WifiRelayId wifiRelayId = WifiRelayId.random();
        WifiRelayStateView wifiRelayState = givenRelayState(wifiRelayId, wifiRelayStateView().state(state).build());

        // when
        MvcTestResult result = getWifiRelayState(wifiRelayId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.state").isEqualTo(state.name());
        assertThat(result).bodyJson().extractingPath("$.queriedAt").isEqualTo(wifiRelayState.queriedAt().toString());
    }

    @Test
    void getWifiRelayState_unknownId_is404() {
        // given
        WifiRelayId unknown = givenUnknownRelayState();

        // when
        MvcTestResult result = getWifiRelayState(unknown);

        // then
        expectWifiRelayNotFound(result);
    }

    @Test
    void getWifiRelayState_withInvalidId_is400() {
        // when
        MvcTestResult result = getWifiRelayState("not-a-uuid");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
    }

    // ------------------------------------------------------------------------
    // getWifiRelayConnectionTest

    @ParameterizedTest
    @EnumSource(value = WifiRelayState.class, names = {"ON", "OFF"})
    void getWifiRelayConnectionTest_relayAnswers_returnsTheStateTheResponseTimeAndWhenItWasTested(WifiRelayState state) {
        // given
        WifiRelayId wifiRelayId = WifiRelayId.random();
        WifiRelayConnectionTestView connectionTest = givenConnectionTest(wifiRelayId, wifiRelayConnectionTestView().state(state).build());

        // when
        MvcTestResult result = getWifiRelayConnectionTest(wifiRelayId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.state").isEqualTo(state.name());
        assertThat(result).bodyJson().extractingPath("$.responseTimeInMillis").asNumber().extracting(Number::longValue).isEqualTo(
                connectionTest.responseTimeInMillis());
        assertThat(result).bodyJson().extractingPath("$.testedAt").isEqualTo(connectionTest.testedAt().toString());
    }

    @Test
    void getWifiRelayConnectionTest_relayDoesNotAnswer_isUnreachableWithoutResponseTime() {
        // given
        WifiRelayId wifiRelayId = WifiRelayId.random();
        WifiRelayConnectionTestView connectionTest = givenConnectionTest(wifiRelayId, //
                wifiRelayConnectionTestView().state(WifiRelayState.UNREACHABLE).responseTimeInMillis(null).build());

        // when
        MvcTestResult result = getWifiRelayConnectionTest(wifiRelayId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.state").isEqualTo(WifiRelayState.UNREACHABLE.name());
        assertThat(result).bodyJson().extractingPath("$.responseTimeInMillis").isNull();
        assertThat(result).bodyJson().extractingPath("$.testedAt").isEqualTo(connectionTest.testedAt().toString());
    }

    @Test
    void getWifiRelayConnectionTest_answerInUnderAMillisecond_isSent() {
        // given – a relay on the same network answers in under 1 ms: 0 is a response time (@PositiveOrZero)
        WifiRelayId wifiRelayId = WifiRelayId.random();
        givenConnectionTest(wifiRelayId, wifiRelayConnectionTestView().responseTimeInMillis(0L).build());

        // when
        MvcTestResult result = getWifiRelayConnectionTest(wifiRelayId);

        // then
        assertThat(result).hasStatus(HttpStatus.OK);
        assertThat(result).bodyJson().extractingPath("$.responseTimeInMillis").isEqualTo(0);
    }

    @Test
    void getWifiRelayConnectionTest_unknownId_is404() {
        // given
        WifiRelayId unknown = givenUnknownConnectionTest();

        // when
        MvcTestResult result = getWifiRelayConnectionTest(unknown);

        // then
        expectWifiRelayNotFound(result);
    }

    @Test
    void getWifiRelayConnectionTest_withInvalidId_is400() {
        // when
        MvcTestResult result = getWifiRelayConnectionTest("not-a-uuid");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
    }

    // ------------------------------------------------------------------------
    // createWifiRelay

    @Test
    void createWifiRelay_returns201WithTheLocation() {
        // given
        CreateWifiRelayCommand command = createWifiRelayCommand().build();
        WifiRelayId wifiRelayId = givenCreatedRelay(command);

        // when
        MvcTestResult result = createWifiRelay(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CREATED);
        assertThat(result).hasHeader("Location", "/api/v1/wifi-relays/" + wifiRelayId.getValue());
    }

    @Test
    void createWifiRelay_withoutSocketName_passesNull() {
        // given
        CreateWifiRelayCommand command = createWifiRelayCommand().socketName(null).build();
        givenCreatedRelay(command);

        // when
        MvcTestResult result = createWifiRelay(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CREATED);
        expectCreated(command);
    }

    @Test
    void createWifiRelay_withTheIpAddressOfAnotherRelay_is409WithTheCode() {
        // given
        CreateWifiRelayCommand command = createWifiRelayCommand().build();
        givenCreateRejectedWith(command, new WifiRelayIpAddressAlreadyUsedException(command.ipAddress(), WifiRelayId.random()));

        // when
        MvcTestResult result = createWifiRelay(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(WifiRelayIpAddressAlreadyUsedException.CODE);
    }

    @Test
    void createWifiRelay_withoutType_is400() {
        // when – WR-1
        MvcTestResult result = createWifiRelay("""
                { "ipAddress": "192.168.10.42", "socketName": null }
                """);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    @Test
    void createWifiRelay_withUnknownType_is400() {
        // when
        MvcTestResult result = createWifiRelay("""
                { "type": "SHELLY_PRO", "ipAddress": "192.168.10.42", "socketName": null }
                """);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    @Test
    void createWifiRelay_withoutIpAddress_is400() {
        // when – WR-2
        MvcTestResult result = createWifiRelay("""
                { "type": "SHELLY_1_GEN3", "socketName": null }
                """);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    @Test
    void createWifiRelay_withInvalidIpAddress_is400() {
        // when – WR-2: a leading zero is another spelling of the same address
        MvcTestResult result = createWifiRelay("""
                { "type": "SHELLY_1_GEN3", "ipAddress": "192.168.010.42", "socketName": null }
                """);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNothingCreated();
    }

    // ------------------------------------------------------------------------
    // updateWifiRelay

    @Test
    void updateWifiRelay_passesTheCommandAndIs204() {
        // given
        UpdateWifiRelayCommand command = updateWifiRelayCommand().build();

        // when
        MvcTestResult result = updateWifiRelay(command);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectUpdated(command);
    }

    @Test
    void updateWifiRelay_unknownId_is404() {
        // given
        UpdateWifiRelayCommand command = updateWifiRelayCommand().build();
        givenUpdateRejectedWith(command, ResourceNotFoundException.wifiRelay(command.id()));

        // when
        MvcTestResult result = updateWifiRelay(command);

        // then
        expectWifiRelayNotFound(result);
    }

    @Test
    void updateWifiRelay_withTheIpAddressOfAnotherRelay_is409WithTheCode() {
        // given
        UpdateWifiRelayCommand command = updateWifiRelayCommand().build();
        givenUpdateRejectedWith(command, new WifiRelayIpAddressAlreadyUsedException(command.ipAddress(), WifiRelayId.random()));

        // when
        MvcTestResult result = updateWifiRelay(command);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(WifiRelayIpAddressAlreadyUsedException.CODE);
    }

    @Test
    void updateWifiRelay_withoutType_is400() {
        // when – WR-1
        MvcTestResult result = updateWifiRelay(WifiRelayId.random(), """
                { "ipAddress": "192.168.10.42", "socketName": null }
                """);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNotUpdated();
    }

    @Test
    void updateWifiRelay_withoutIpAddress_is400() {
        // when – WR-2
        MvcTestResult result = updateWifiRelay(WifiRelayId.random(), """
                { "type": "SHELLY_1_GEN3", "socketName": null }
                """);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNotUpdated();
    }

    @Test
    void updateWifiRelay_withInvalidIpAddress_is400() {
        // when – WR-2
        MvcTestResult result = updateWifiRelay(WifiRelayId.random(), """
                { "type": "SHELLY_1_GEN3", "ipAddress": "192.168.10.256", "socketName": null }
                """);

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNotUpdated();
    }

    // ------------------------------------------------------------------------
    // switchOffWifiRelay

    @Test
    void switchOffWifiRelay_switchesOffAndIs204() {
        // given
        WifiRelayId wifiRelayId = WifiRelayId.random();

        // when
        MvcTestResult result = switchOffWifiRelay(wifiRelayId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(result).hasBodyTextEqualTo("");
        expectSwitchedOff(wifiRelayId);
    }

    @Test
    void switchOffWifiRelay_unknownId_is404() {
        // given
        WifiRelayId unknown = WifiRelayId.random();
        givenSwitchOffRejectedWith(unknown, ResourceNotFoundException.wifiRelay(unknown));

        // when
        MvcTestResult result = switchOffWifiRelay(unknown);

        // then
        expectWifiRelayNotFound(result);
    }

    @Test
    void switchOffWifiRelay_relayDoesNotConfirm_is409WithTheCode() {
        // given – WR-7
        WifiRelayId wifiRelayId = WifiRelayId.random();
        givenSwitchOffRejectedWith(wifiRelayId, WifiRelayNotSwitchedOffException.switchOff(wifiRelayId));

        // when
        MvcTestResult result = switchOffWifiRelay(wifiRelayId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(WifiRelayNotSwitchedOffException.CODE);
    }

    @Test
    void switchOffWifiRelay_withInvalidId_is400() {
        // when
        MvcTestResult result = switchOffWifiRelay("not-a-uuid");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNotSwitchedOff();
    }

    // ------------------------------------------------------------------------
    // deleteWifiRelay

    @Test
    void deleteWifiRelay_withoutForce_switchesOffFirstAndIs204() {
        // given
        WifiRelayId wifiRelayId = WifiRelayId.random();

        // when
        MvcTestResult result = deleteWifiRelay(wifiRelayId);

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(result).hasBodyTextEqualTo("");
        expectDeleted(wifiRelayId, false);
    }

    @Test
    void deleteWifiRelay_withForceFalse_switchesOffFirstAndIs204() {
        // given
        WifiRelayId wifiRelayId = WifiRelayId.random();

        // when
        MvcTestResult result = deleteWifiRelay(wifiRelayId.getValue().toString(), "false");

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        expectDeleted(wifiRelayId, false);
    }

    @Test
    void deleteWifiRelay_withForce_deletesWithoutSwitchingOffAndIs204() {
        // given – „Trotzdem löschen“ (WR-8)
        WifiRelayId wifiRelayId = WifiRelayId.random();

        // when
        MvcTestResult result = deleteWifiRelay(wifiRelayId.getValue().toString(), "true");

        // then
        assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(result).hasBodyTextEqualTo("");
        expectDeleted(wifiRelayId, true);
    }

    @Test
    void deleteWifiRelay_unknownId_is404() {
        // given
        WifiRelayId unknown = WifiRelayId.random();
        givenDeleteRejectedWith(unknown, ResourceNotFoundException.wifiRelay(unknown));

        // when
        MvcTestResult result = deleteWifiRelay(unknown);

        // then
        expectWifiRelayNotFound(result);
    }

    @Test
    void deleteWifiRelay_relayDoesNotConfirmTheSwitchOff_is409WithTheCode() {
        // given – WR-8
        WifiRelayId wifiRelayId = WifiRelayId.random();
        givenDeleteRejectedWith(wifiRelayId, WifiRelayNotSwitchedOffException.delete(wifiRelayId));

        // when
        MvcTestResult result = deleteWifiRelay(wifiRelayId);

        // then
        assertThat(result).hasStatus(HttpStatus.CONFLICT);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(WifiRelayNotSwitchedOffException.CODE);
    }

    @Test
    void deleteWifiRelay_withInvalidId_is400() {
        // when
        MvcTestResult result = deleteWifiRelay("not-a-uuid", "false");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNotDeleted();
    }

    @Test
    void deleteWifiRelay_withInvalidForce_is400() {
        // when
        MvcTestResult result = deleteWifiRelay(WifiRelayId.random().getValue().toString(), "yes please");

        // then
        assertThat(result).hasStatus(HttpStatus.BAD_REQUEST);
        expectNotDeleted();
    }

    // ------------------------------------------------------------------------
    // given

    private void givenRelays(WifiRelayView... wifiRelays) {
        when(this.wifiRelayReadFacade.getWifiRelays()).thenReturn(List.of(wifiRelays));
    }

    private WifiRelayView givenRelay() {
        WifiRelayView wifiRelay = wifiRelayView().build();
        when(this.wifiRelayReadFacade.getWifiRelay(wifiRelay.id())).thenReturn(Optional.of(wifiRelay));

        return wifiRelay;
    }

    private WifiRelayId givenUnknownRelay() {
        WifiRelayId unknown = WifiRelayId.random();
        when(this.wifiRelayReadFacade.getWifiRelay(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private WifiRelayStateView givenRelayState(WifiRelayId wifiRelayId, WifiRelayStateView wifiRelayState) {
        when(this.wifiRelayReadFacade.getWifiRelayState(wifiRelayId)).thenReturn(Optional.of(wifiRelayState));

        return wifiRelayState;
    }

    private WifiRelayId givenUnknownRelayState() {
        WifiRelayId unknown = WifiRelayId.random();
        when(this.wifiRelayReadFacade.getWifiRelayState(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private WifiRelayConnectionTestView givenConnectionTest(WifiRelayId wifiRelayId, WifiRelayConnectionTestView connectionTest) {
        when(this.wifiRelayReadFacade.getWifiRelayConnectionTest(wifiRelayId)).thenReturn(Optional.of(connectionTest));

        return connectionTest;
    }

    private WifiRelayId givenUnknownConnectionTest() {
        WifiRelayId unknown = WifiRelayId.random();
        when(this.wifiRelayReadFacade.getWifiRelayConnectionTest(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private WifiRelayId givenCreatedRelay(CreateWifiRelayCommand command) {
        WifiRelayId wifiRelayId = WifiRelayId.random();
        when(this.wifiRelayCreate.process(command)).thenReturn(wifiRelayId);

        return wifiRelayId;
    }

    private void givenCreateRejectedWith(CreateWifiRelayCommand command, RuntimeException rejection) {
        when(this.wifiRelayCreate.process(command)).thenThrow(rejection);
    }

    private void givenUpdateRejectedWith(UpdateWifiRelayCommand command, RuntimeException rejection) {
        doThrow(rejection).when(this.wifiRelayUpdate).process(command);
    }

    private void givenSwitchOffRejectedWith(WifiRelayId wifiRelayId, RuntimeException rejection) {
        doThrow(rejection).when(this.wifiRelaySwitchOff).process(wifiRelayId);
    }

    private void givenDeleteRejectedWith(WifiRelayId wifiRelayId, RuntimeException rejection) {
        doThrow(rejection).when(this.wifiRelayDelete).process(wifiRelayId, false);
    }

    // ------------------------------------------------------------------------
    // when

    private MvcTestResult getWifiRelays() {
        return this.mvc.get().uri("/api/v1/wifi-relays").exchange();
    }

    private MvcTestResult getWifiRelay(WifiRelayId wifiRelayId) {
        return getWifiRelay(wifiRelayId.getValue().toString());
    }

    private MvcTestResult getWifiRelay(String wifiRelayId) {
        return this.mvc.get().uri("/api/v1/wifi-relays/{wifiRelayId}", wifiRelayId).exchange();
    }

    private MvcTestResult getWifiRelayState(WifiRelayId wifiRelayId) {
        return getWifiRelayState(wifiRelayId.getValue().toString());
    }

    private MvcTestResult getWifiRelayState(String wifiRelayId) {
        return this.mvc.get().uri("/api/v1/wifi-relays/{wifiRelayId}/state", wifiRelayId).exchange();
    }

    private MvcTestResult getWifiRelayConnectionTest(WifiRelayId wifiRelayId) {
        return getWifiRelayConnectionTest(wifiRelayId.getValue().toString());
    }

    private MvcTestResult getWifiRelayConnectionTest(String wifiRelayId) {
        return this.mvc.get().uri("/api/v1/wifi-relays/{wifiRelayId}/connection-test", wifiRelayId).exchange();
    }

    private MvcTestResult createWifiRelay(CreateWifiRelayCommand command) {
        return createWifiRelay(Json.write(command));
    }

    private MvcTestResult createWifiRelay(String body) {
        return this.mvc.post().uri("/api/v1/wifi-relays") //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult updateWifiRelay(UpdateWifiRelayCommand command) {
        return updateWifiRelay(command.id(), Json.write(command));
    }

    private MvcTestResult updateWifiRelay(WifiRelayId wifiRelayId, String body) {
        return this.mvc.put().uri("/api/v1/wifi-relays/{wifiRelayId}", wifiRelayId.getValue()) //
                .contentType(MediaType.APPLICATION_JSON) //
                .content(body) //
                .exchange();
    }

    private MvcTestResult switchOffWifiRelay(WifiRelayId wifiRelayId) {
        return switchOffWifiRelay(wifiRelayId.getValue().toString());
    }

    private MvcTestResult switchOffWifiRelay(String wifiRelayId) {
        return this.mvc.put().uri("/api/v1/wifi-relays/{wifiRelayId}/switch-off", wifiRelayId).exchange();
    }

    private MvcTestResult deleteWifiRelay(WifiRelayId wifiRelayId) {
        return this.mvc.delete().uri("/api/v1/wifi-relays/{wifiRelayId}", wifiRelayId.getValue()).exchange();
    }

    private MvcTestResult deleteWifiRelay(String wifiRelayId, String force) {
        return this.mvc.delete().uri("/api/v1/wifi-relays/{wifiRelayId}?force={force}", wifiRelayId, force).exchange();
    }

    // ------------------------------------------------------------------------
    // then

    private void expectWifiRelayNotFound(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(result).bodyJson().extractingPath("$.code").isEqualTo(ResourceNotFoundException.CODE);
        assertThat(result).bodyJson().extractingPath("$.resource").isEqualTo(Resource.WIFI_RELAY.name());
    }

    private void expectCreated(CreateWifiRelayCommand command) {
        verify(this.wifiRelayCreate).process(command);
    }

    private void expectNothingCreated() {
        verify(this.wifiRelayCreate, never()).process(any());
    }

    private void expectUpdated(UpdateWifiRelayCommand command) {
        verify(this.wifiRelayUpdate).process(command);
    }

    private void expectNotUpdated() {
        verify(this.wifiRelayUpdate, never()).process(any());
    }

    private void expectSwitchedOff(WifiRelayId wifiRelayId) {
        verify(this.wifiRelaySwitchOff).process(wifiRelayId);
    }

    private void expectNotSwitchedOff() {
        verify(this.wifiRelaySwitchOff, never()).process(any());
    }

    private void expectDeleted(WifiRelayId wifiRelayId, boolean force) {
        verify(this.wifiRelayDelete).process(wifiRelayId, force);
    }

    private void expectNotDeleted() {
        verify(this.wifiRelayDelete, never()).process(any(), anyBoolean());
    }

}
