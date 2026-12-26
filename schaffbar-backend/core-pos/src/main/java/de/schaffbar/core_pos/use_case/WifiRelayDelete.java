package de.schaffbar.core_pos.use_case;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayService;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayState;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;
import de.schaffbar.core_pos.rest.client.WifiRelayClient;
import de.schaffbar.core_pos.rest.client.WifiRelayClient.WifiRelayAnswer;
import de.schaffbar.core_pos.shared.cqrs.Command;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.WifiRelayNotSwitchedOffException;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Service
@Validated
@RequiredArgsConstructor
public class WifiRelayDelete {

    private final @NonNull WifiRelayService wifiRelayService;

    private final @NonNull WifiRelayClient wifiRelayClient;

    // force: delete without switching off („Trotzdem löschen“) – the relay is not called (WR-8)
    @Command
    public void process(@NotNull @Valid WifiRelayId wifiRelayId, boolean force) {
        WifiRelayView wifiRelay = this.wifiRelayService.getWifiRelay(wifiRelayId) //
                .orElseThrow(() -> ResourceNotFoundException.wifiRelay(wifiRelayId));

        if (force) {
            this.wifiRelayService.deleteWifiRelay(wifiRelayId, false);
            return;
        }

        // the relay is switched off before the row is deleted – if the delete fails then, it stays off, which is harmless
        WifiRelayAnswer answer = this.wifiRelayClient.switchOff(wifiRelay);
        ensureSwitchedOff(answer, wifiRelayId);

        this.wifiRelayService.deleteWifiRelay(wifiRelayId, true);
    }

    // ------------------------------------------------------------------------
    // helper

    // WR-8 – switched off (WR-7) before it is deleted
    private void ensureSwitchedOff(WifiRelayAnswer answer, WifiRelayId wifiRelayId) {
        if (answer.state() != WifiRelayState.OFF) {
            throw WifiRelayNotSwitchedOffException.delete(wifiRelayId);
        }
    }

}
