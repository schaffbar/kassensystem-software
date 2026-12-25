package de.schaffbar.core_pos.domain.wifi_relay;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

public interface WifiRelayCommands {

    @Builder
    @Validated
    record CreateWifiRelayCommand( //
            @NotNull WifiRelayType type, //
            @NotNull @Valid IpAddress ipAddress, //
            String socketName //
    ) {}

    @Builder
    @Validated
    record UpdateWifiRelayCommand( //
            @NotNull @Valid WifiRelayId id, //
            @NotNull WifiRelayType type, //
            @NotNull @Valid IpAddress ipAddress, //
            String socketName //
    ) {}

}
