package de.schaffbar.core_pos.use_case;

import static de.schaffbar.core_pos.builder.ViewBuilder.wifiRelayView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayService;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayState;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;
import de.schaffbar.core_pos.rest.client.WifiRelayClient;
import de.schaffbar.core_pos.rest.client.WifiRelayClient.WifiRelayAnswer;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.exception.WifiRelayNotSwitchedOffException;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@ExtendWith(MockitoExtension.class)
class WifiRelaySwitchOffTest {

    @Mock
    private WifiRelayService wifiRelayService;

    @Mock
    private WifiRelayClient wifiRelayClient;

    @InjectMocks
    private WifiRelaySwitchOff wifiRelaySwitchOff;

    @Test
    void switchesOffARelayThatConfirms() {
        // given
        WifiRelayView wifiRelay = givenRelay();
        givenSwitchOffAnswers(wifiRelay, WifiRelayAnswer.answered(WifiRelayState.OFF, 38));

        // when
        this.wifiRelaySwitchOff.process(wifiRelay.id());

        // then
        expectSwitchOffSentTo(wifiRelay);
    }

    @Test
    void rejectsARelayThatDoesNotConfirm() {
        // given – WR-7
        WifiRelayView wifiRelay = givenRelay();
        givenSwitchOffAnswers(wifiRelay, WifiRelayAnswer.unreachable());

        // when
        Throwable thrown = catchThrowable(() -> this.wifiRelaySwitchOff.process(wifiRelay.id()));

        // then
        assertThat(thrown) //
                .isInstanceOf(WifiRelayNotSwitchedOffException.class) //
                .hasFieldOrPropertyWithValue("code", WifiRelayNotSwitchedOffException.CODE) //
                .hasMessageContaining(wifiRelay.id().getValue().toString());
        expectSwitchOffSentTo(wifiRelay);
    }

    @Test
    void rejectsAnUnknownRelayWithoutCallingIt() {
        // given
        WifiRelayId unknown = givenUnknownRelay();

        // when
        Throwable thrown = catchThrowable(() -> this.wifiRelaySwitchOff.process(unknown));

        // then
        assertThat(thrown) //
                .isInstanceOf(ResourceNotFoundException.class) //
                .hasFieldOrPropertyWithValue("resource", Resource.WIFI_RELAY);
        expectRelayNotCalled();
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

    private void givenSwitchOffAnswers(WifiRelayView wifiRelay, WifiRelayAnswer answer) {
        when(this.wifiRelayClient.switchOff(wifiRelay)).thenReturn(answer);
    }

    // ------------------------------------------------------------------------
    // then

    private void expectSwitchOffSentTo(WifiRelayView wifiRelay) {
        verify(this.wifiRelayClient).switchOff(wifiRelay);
    }

    private void expectRelayNotCalled() {
        verifyNoInteractions(this.wifiRelayClient);
    }

}
