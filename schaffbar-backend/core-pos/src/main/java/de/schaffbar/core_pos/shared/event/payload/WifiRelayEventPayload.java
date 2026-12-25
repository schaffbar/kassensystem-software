package de.schaffbar.core_pos.shared.event.payload;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayType;
import de.schaffbar.core_pos.shared.event.EventPayload;
import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

public interface WifiRelayEventPayload extends EventPayload {

    record WifiRelayCreatedPayload( //
            @Valid @NotNull WifiRelayId id, //
            @NotNull WifiRelayType type, //
            @Valid @NotNull IpAddress ipAddress, //
            String socketName //
    ) implements WifiRelayEventPayload {}

    record WifiRelayUpdatedPayload( //
            @Valid @NotNull WifiRelayId id, //
            @NotNull WifiRelayType type, //
            @Valid @NotNull IpAddress ipAddress, //
            String socketName //
    ) implements WifiRelayEventPayload {}

}
