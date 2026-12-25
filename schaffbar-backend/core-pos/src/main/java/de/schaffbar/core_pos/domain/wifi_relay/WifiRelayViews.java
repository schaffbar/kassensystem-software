package de.schaffbar.core_pos.domain.wifi_relay;

import java.time.Instant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;
import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Mapper(unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface WifiRelayViews {

    WifiRelayViews MAPPER = Mappers.getMapper(WifiRelayViews.class);

    // ------------------------------------------------------------------------
    // mapper

    WifiRelayView toWifiRelayView(WifiRelay wifiRelay);

    // ------------------------------------------------------------------------
    // views

    @Builder
    @Validated
    record WifiRelayView( //
            @NotNull @Valid WifiRelayId id, //
            @NotNull WifiRelayType type, //
            @NotNull @Valid IpAddress ipAddress, //
            String socketName, //
            @NotNull Instant createdAt //
    ) {}

}
