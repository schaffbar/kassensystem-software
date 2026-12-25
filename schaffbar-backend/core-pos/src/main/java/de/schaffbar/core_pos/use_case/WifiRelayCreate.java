package de.schaffbar.core_pos.use_case;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.CreateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayService;
import de.schaffbar.core_pos.shared.cqrs.Command;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Service
@Validated
@RequiredArgsConstructor
public class WifiRelayCreate {

    private final @NonNull WifiRelayService wifiRelayService;

    @Command
    public WifiRelayId process(@NotNull @Valid CreateWifiRelayCommand command) {
        return this.wifiRelayService.createWifiRelay(command);
    }

}
