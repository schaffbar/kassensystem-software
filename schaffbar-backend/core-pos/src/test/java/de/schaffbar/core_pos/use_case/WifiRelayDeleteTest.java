package de.schaffbar.core_pos.use_case;

import static de.schaffbar.core_pos.builder.ViewBuilder.wifiRelayView;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InOrder;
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
class WifiRelayDeleteTest {

    @Mock
    private WifiRelayService wifiRelayService;

    @Mock
    private WifiRelayClient wifiRelayClient;

    @InjectMocks
    private WifiRelayDelete wifiRelayDelete;

    @Test
    void switchesOffFirstThenDeletes() {
        // given – WR-8
        WifiRelayView wifiRelay = givenRelay();
        givenSwitchOffAnswers(wifiRelay, WifiRelayAnswer.answered(WifiRelayState.OFF, 38));

        // when
        this.wifiRelayDelete.process(wifiRelay.id(), false);

        // then
        expectSwitchedOffThenDeleted(wifiRelay);
    }

    @Test
    void rejectsARelayThatDoesNotConfirmTheSwitchOffAndDeletesNothing() {
        // given – WR-8
        WifiRelayView wifiRelay = givenRelay();
        givenSwitchOffAnswers(wifiRelay, WifiRelayAnswer.unreachable());

        // when
        Throwable thrown = catchThrowable(() -> this.wifiRelayDelete.process(wifiRelay.id(), false));

        // then
        assertThat(thrown) //
                .isInstanceOf(WifiRelayNotSwitchedOffException.class) //
                .hasFieldOrPropertyWithValue("code", WifiRelayNotSwitchedOffException.CODE) //
                .hasMessageContaining(wifiRelay.id().getValue().toString());
        expectNotDeleted();
    }

    @Test
    void withForceDeletesWithoutCallingTheRelay() {
        // given – „Trotzdem löschen“ (WR-8)
        WifiRelayView wifiRelay = givenRelay();

        // when
        this.wifiRelayDelete.process(wifiRelay.id(), true);

        // then
        expectDeletedWithoutSwitchingOff(wifiRelay);
        expectRelayNotCalled();
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void rejectsAnUnknownRelayWithoutCallingIt(boolean force) {
        // given
        WifiRelayId unknown = givenUnknownRelay();

        // when
        Throwable thrown = catchThrowable(() -> this.wifiRelayDelete.process(unknown, force));

        // then
        assertThat(thrown) //
                .isInstanceOf(ResourceNotFoundException.class) //
                .hasFieldOrPropertyWithValue("resource", Resource.WIFI_RELAY);
        expectRelayNotCalled();
        expectNotDeleted();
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

    private void expectSwitchedOffThenDeleted(WifiRelayView wifiRelay) {
        InOrder order = inOrder(this.wifiRelayClient, this.wifiRelayService);
        order.verify(this.wifiRelayClient).switchOff(wifiRelay);
        order.verify(this.wifiRelayService).deleteWifiRelay(wifiRelay.id(), true);
    }

    private void expectDeletedWithoutSwitchingOff(WifiRelayView wifiRelay) {
        verify(this.wifiRelayService).deleteWifiRelay(wifiRelay.id(), false);
    }

    private void expectNotDeleted() {
        verify(this.wifiRelayService, never()).deleteWifiRelay(any(), anyBoolean());
    }

    private void expectRelayNotCalled() {
        verifyNoInteractions(this.wifiRelayClient);
    }

}
