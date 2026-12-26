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

// switches the relay itself – no row changes, so no service command and no event
@Service
@Validated
@RequiredArgsConstructor
public class WifiRelaySwitchOff {

    private final @NonNull WifiRelayService wifiRelayService;

    private final @NonNull WifiRelayClient wifiRelayClient;

    @Command
    public void process(@NotNull @Valid WifiRelayId wifiRelayId) {
        WifiRelayView wifiRelay = this.wifiRelayService.getWifiRelay(wifiRelayId) //
                .orElseThrow(() -> ResourceNotFoundException.wifiRelay(wifiRelayId));

        WifiRelayAnswer answer = this.wifiRelayClient.switchOff(wifiRelay);
        ensureSwitchedOff(answer, wifiRelayId);
    }

    // ------------------------------------------------------------------------
    // helper

    // WR-7
    private void ensureSwitchedOff(WifiRelayAnswer answer, WifiRelayId wifiRelayId) {
        if (answer.state() != WifiRelayState.OFF) {
            throw WifiRelayNotSwitchedOffException.switchOff(wifiRelayId);
        }
    }

}
