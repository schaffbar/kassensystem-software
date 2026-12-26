package de.schaffbar.core_pos.read_facade;

import static de.schaffbar.core_pos.builder.ViewBuilder.wifiRelayView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayService;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayState;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;
import de.schaffbar.core_pos.read_facade.WifiRelayStateViews.WifiRelayConnectionTestView;
import de.schaffbar.core_pos.read_facade.WifiRelayStateViews.WifiRelayStateView;
import de.schaffbar.core_pos.rest.client.WifiRelayClient;
import de.schaffbar.core_pos.rest.client.WifiRelayClient.WifiRelayAnswer;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@ExtendWith(MockitoExtension.class)
class WifiRelayReadFacadeTest {

    @Mock
    private WifiRelayService wifiRelayService;

    @Mock
    private WifiRelayClient wifiRelayClient;

    @InjectMocks
    private WifiRelayReadFacade wifiRelayReadFacade;

    // ------------------------------------------------------------------------
    // getWifiRelayState

    @ParameterizedTest
    @EnumSource(value = WifiRelayState.class, names = {"ON", "OFF"})
    void getWifiRelayState_returnsWhatTheRelayAnsweredAndWhenItWasAsked(WifiRelayState state) {
        // given
        WifiRelayView wifiRelay = givenRelay();
        givenRelayAnswers(wifiRelay, WifiRelayAnswer.answered(state, 38));
        Instant before = Instant.now();

        // when
        Optional<WifiRelayStateView> wifiRelayState = this.wifiRelayReadFacade.getWifiRelayState(wifiRelay.id());

        // then
        assertThat(wifiRelayState).isPresent();
        assertThat(wifiRelayState.get().state()).isEqualTo(state);
        assertThat(wifiRelayState.get().queriedAt()).isBetween(before, Instant.now());
    }

    @Test
    void getWifiRelayState_relayDoesNotAnswer_isUnreachable() {
        // given
        WifiRelayView wifiRelay = givenRelay();
        givenRelayAnswers(wifiRelay, WifiRelayAnswer.unreachable());

        // when
        Optional<WifiRelayStateView> wifiRelayState = this.wifiRelayReadFacade.getWifiRelayState(wifiRelay.id());

        // then
        assertThat(wifiRelayState).isPresent();
        assertThat(wifiRelayState.get().state()).isEqualTo(WifiRelayState.UNREACHABLE);
    }

    @Test
    void getWifiRelayState_unknownRelay_isEmptyAndAsksNoRelay() {
        // given
        WifiRelayId unknown = givenUnknownRelay();

        // when
        Optional<WifiRelayStateView> wifiRelayState = this.wifiRelayReadFacade.getWifiRelayState(unknown);

        // then
        assertThat(wifiRelayState).isEmpty();
        expectNoRelayAsked();
    }

    // ------------------------------------------------------------------------
    // getWifiRelayConnectionTest

    @ParameterizedTest
    @EnumSource(value = WifiRelayState.class, names = {"ON", "OFF"})
    void getWifiRelayConnectionTest_returnsTheStateTheResponseTimeAndWhenItWasTested(WifiRelayState state) {
        // given
        WifiRelayView wifiRelay = givenRelay();
        givenRelayAnswers(wifiRelay, WifiRelayAnswer.answered(state, 38));
        Instant before = Instant.now();

        // when
        Optional<WifiRelayConnectionTestView> connectionTest = this.wifiRelayReadFacade.getWifiRelayConnectionTest(wifiRelay.id());

        // then
        assertThat(connectionTest).isPresent();
        assertThat(connectionTest.get().state()).isEqualTo(state);
        assertThat(connectionTest.get().responseTimeInMillis()).isEqualTo(38L);
        assertThat(connectionTest.get().testedAt()).isBetween(before, Instant.now());
    }

    @Test
    void getWifiRelayConnectionTest_relayDoesNotAnswer_isUnreachableWithoutResponseTime() {
        // given
        WifiRelayView wifiRelay = givenRelay();
        givenRelayAnswers(wifiRelay, WifiRelayAnswer.unreachable());

        // when
        Optional<WifiRelayConnectionTestView> connectionTest = this.wifiRelayReadFacade.getWifiRelayConnectionTest(wifiRelay.id());

        // then
        assertThat(connectionTest).isPresent();
        assertThat(connectionTest.get().state()).isEqualTo(WifiRelayState.UNREACHABLE);
        assertThat(connectionTest.get().responseTimeInMillis()).isNull();
    }

    @Test
    void getWifiRelayConnectionTest_unknownRelay_isEmptyAndAsksNoRelay() {
        // given
        WifiRelayId unknown = givenUnknownRelay();

        // when
        Optional<WifiRelayConnectionTestView> connectionTest = this.wifiRelayReadFacade.getWifiRelayConnectionTest(unknown);

        // then
        assertThat(connectionTest).isEmpty();
        expectNoRelayAsked();
    }

    // ------------------------------------------------------------------------
    // given

    private WifiRelayView givenRelay() {
        WifiRelayView wifiRelay = wifiRelayView().build();
        when(this.wifiRelayService.getWifiRelay(wifiRelay.id())).thenReturn(Optional.of(wifiRelay));

        return wifiRelay;
    }

    private WifiRelayId givenUnknownRelay() {
        WifiRelayId unknown = WifiRelayId.random();
        when(this.wifiRelayService.getWifiRelay(unknown)).thenReturn(Optional.empty());

        return unknown;
    }

    private void givenRelayAnswers(WifiRelayView wifiRelay, WifiRelayAnswer answer) {
        when(this.wifiRelayClient.getState(wifiRelay)).thenReturn(answer);
    }

    // ------------------------------------------------------------------------
    // then

    private void expectNoRelayAsked() {
        verify(this.wifiRelayClient, never()).getState(any());
    }

}
