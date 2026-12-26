package de.schaffbar.core_pos.domain.wifi_relay;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

import de.schaffbar.core_pos.shared.event.EventType;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.event.payload.WifiRelayEventPayload.WifiRelayDeletedPayload;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@NoArgsConstructor(access = AccessLevel.PRIVATE)
final class WifiRelayEventFactory {

    static SchaffbarEvent wifiRelayCreated(WifiRelay wifiRelay) {
        var payload = WifiRelayPayloadMapper.MAPPER.toWifiRelayCreatedPayload(wifiRelay);
        payload.validate();

        return SchaffbarEvent.wifiRelayEvent(EventType.WIFI_RELAY_CREATED, wifiRelay.getId(), payload);
    }

    static SchaffbarEvent wifiRelayUpdated(WifiRelay wifiRelay) {
        var payload = WifiRelayPayloadMapper.MAPPER.toWifiRelayUpdatedPayload(wifiRelay);
        payload.validate();

        return SchaffbarEvent.wifiRelayEvent(EventType.WIFI_RELAY_UPDATED, wifiRelay.getId(), payload);
    }

    static SchaffbarEvent wifiRelayDeleted(WifiRelayId wifiRelayId, boolean switchedOff) {
        var payload = new WifiRelayDeletedPayload(wifiRelayId, switchedOff);
        payload.validate();

        return SchaffbarEvent.wifiRelayEvent(EventType.WIFI_RELAY_DELETED, wifiRelayId, payload);
    }

}
