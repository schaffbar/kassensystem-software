package de.schaffbar.core_pos.domain.wifi_relay.web;

import java.time.Instant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.CreateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.UpdateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayState;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayType;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;
import de.schaffbar.core_pos.read_facade.WifiRelayStateViews.WifiRelayConnectionTestView;
import de.schaffbar.core_pos.read_facade.WifiRelayStateViews.WifiRelayStateView;
import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.ValueObjectMapper;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Mapper(unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface WifiRelayApiModel extends ValueObjectMapper {

    WifiRelayApiModel MAPPER = Mappers.getMapper(WifiRelayApiModel.class);

    // ------------------------------------------------------------------------
    // mapping view to response

    @Mapping(target = "id", source = "id.value")
    @Mapping(target = "ipAddress", source = "ipAddress.value")
    WifiRelayApiDto toWifiRelayApiDto(WifiRelayView wifiRelay);

    WifiRelayStateApiDto toWifiRelayStateApiDto(WifiRelayStateView wifiRelayState);

    WifiRelayConnectionTestApiDto toWifiRelayConnectionTestApiDto(WifiRelayConnectionTestView wifiRelayConnectionTest);

    // ------------------------------------------------------------------------
    // mapping request body to command

    CreateWifiRelayCommand toCreateWifiRelayCommand(CreateWifiRelayRequestBody requestBody);

    UpdateWifiRelayCommand toUpdateWifiRelayCommand(WifiRelayId id, UpdateWifiRelayRequestBody requestBody);

    // ------------------------------------------------------------------------
    // response

    record WifiRelayApiDto( //
            @NotBlank String id, //
            @NotNull WifiRelayType type, //
            @NotBlank String ipAddress, //
            String socketName, //
            @NotNull Instant createdAt //
    ) {}

    record WifiRelayStateApiDto( //
            @NotNull WifiRelayState state, //
            @NotNull Instant queriedAt //
    ) {}

    record WifiRelayConnectionTestApiDto( //
            @NotNull WifiRelayState state, //
            @PositiveOrZero Long responseTimeInMillis, // null exactly when the relay does not answer (UNREACHABLE)
            @NotNull Instant testedAt //
    ) {}

    // ------------------------------------------------------------------------
    // request body

    record CreateWifiRelayRequestBody( //
            @NotNull WifiRelayType type, //
            @NotNull @Valid IpAddress ipAddress, //
            String socketName //
    ) {}

    record UpdateWifiRelayRequestBody( //
            @NotNull WifiRelayType type, //
            @NotNull @Valid IpAddress ipAddress, //
            String socketName //
    ) {}

}
