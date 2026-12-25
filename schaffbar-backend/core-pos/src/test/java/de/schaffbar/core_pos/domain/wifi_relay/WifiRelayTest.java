package de.schaffbar.core_pos.domain.wifi_relay;

import static de.schaffbar.core_pos.builder.CommandBuilder.createWifiRelayCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.updateWifiRelayCommand;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.CreateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.UpdateWifiRelayCommand;
import de.schaffbar.core_pos.shared.event.EventType;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.event.payload.WifiRelayEventPayload.WifiRelayUpdatedPayload;

class WifiRelayTest {

    // ------------------------------------------------------------------------
    // of

    @Test
    void of_createsARelayWithTypeIpAddressAndSocketName() {
        // given
        CreateWifiRelayCommand command = createWifiRelayCommand().build();

        // when
        WifiRelay wifiRelay = WifiRelay.of(command);

        // then
        assertThat(wifiRelay.getId()).isNotNull();
        assertThat(wifiRelay.getType()).isEqualTo(command.type());
        assertThat(wifiRelay.getIpAddress()).isEqualTo(command.ipAddress());
        assertThat(wifiRelay.getSocketName()).isEqualTo(command.socketName());
        assertThat(wifiRelay.getCreatedAt()).isNotNull();
    }

    @Test
    void of_withoutSocketName_createsARelayWithoutSocketName() {
        // given
        CreateWifiRelayCommand command = createWifiRelayCommand().socketName(null).build();

        // when
        WifiRelay wifiRelay = WifiRelay.of(command);

        // then
        assertThat(wifiRelay.getSocketName()).isNull();
    }

    // ------------------------------------------------------------------------
    // update

    @Test
    void update_changesTypeIpAddressAndSocketNameAndReturnsTheEvent() {
        // given
        WifiRelay wifiRelay = WifiRelay.of(createWifiRelayCommand().build());
        UpdateWifiRelayCommand command = updateWifiRelayCommand(wifiRelay.getId()).build();

        // when
        List<SchaffbarEvent> events = wifiRelay.update(command);

        // then
        assertThat(wifiRelay.getType()).isEqualTo(command.type());
        assertThat(wifiRelay.getIpAddress()).isEqualTo(command.ipAddress());
        assertThat(wifiRelay.getSocketName()).isEqualTo(command.socketName());

        WifiRelayUpdatedPayload payload = expectSingleEvent(events, EventType.WIFI_RELAY_UPDATED, wifiRelay) //
                .deserializeAndValidatePayload(WifiRelayUpdatedPayload.class);
        assertThat(payload.id()).isEqualTo(wifiRelay.getId());
        assertThat(payload.type()).isEqualTo(command.type());
        assertThat(payload.ipAddress()).isEqualTo(command.ipAddress());
        assertThat(payload.socketName()).isEqualTo(command.socketName());
    }

    @Test
    void update_withoutSocketName_clearsTheSocketName() {
        // given
        WifiRelay wifiRelay = WifiRelay.of(createWifiRelayCommand().build());
        UpdateWifiRelayCommand command = updateWifiRelayCommand(wifiRelay.getId()).socketName(null).build();

        // when
        List<SchaffbarEvent> events = wifiRelay.update(command);

        // then
        assertThat(wifiRelay.getSocketName()).isNull();

        WifiRelayUpdatedPayload payload = expectSingleEvent(events, EventType.WIFI_RELAY_UPDATED, wifiRelay) //
                .deserializeAndValidatePayload(WifiRelayUpdatedPayload.class);
        assertThat(payload.socketName()).isNull();
    }

    // ------------------------------------------------------------------------
    // then

    private SchaffbarEvent expectSingleEvent(List<SchaffbarEvent> events, EventType type, WifiRelay wifiRelay) {
        assertThat(events).hasSize(1);
        SchaffbarEvent event = events.getFirst();
        assertThat(event.getType()).isEqualTo(type);
        assertThat(event.getAggregateId()).isEqualTo(wifiRelay.getId().getValue().toString());

        return event;
    }

}
