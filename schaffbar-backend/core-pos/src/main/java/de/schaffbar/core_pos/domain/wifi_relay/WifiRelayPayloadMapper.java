package de.schaffbar.core_pos.domain.wifi_relay;

import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

import de.schaffbar.core_pos.shared.event.payload.WifiRelayEventPayload.WifiRelayCreatedPayload;
import de.schaffbar.core_pos.shared.event.payload.WifiRelayEventPayload.WifiRelayUpdatedPayload;

@Mapper(unmappedTargetPolicy = ReportingPolicy.ERROR)
interface WifiRelayPayloadMapper {

    WifiRelayPayloadMapper MAPPER = Mappers.getMapper(WifiRelayPayloadMapper.class);

    // ------------------------------------------------------------------------
    // mapper

    WifiRelayCreatedPayload toWifiRelayCreatedPayload(WifiRelay wifiRelay);

    WifiRelayUpdatedPayload toWifiRelayUpdatedPayload(WifiRelay wifiRelay);

}
