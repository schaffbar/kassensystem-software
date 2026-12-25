package de.schaffbar.core_pos.use_case;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.UpdateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayService;
import de.schaffbar.core_pos.shared.cqrs.Command;

@Service
@Validated
@RequiredArgsConstructor
public class WifiRelayUpdate {

    private final @NonNull WifiRelayService wifiRelayService;

    @Command
    public void process(@NotNull @Valid UpdateWifiRelayCommand command) {
        this.wifiRelayService.updateWifiRelay(command);
    }

}
