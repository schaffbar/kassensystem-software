package de.schaffbar.core_pos.domain.wifi_relay;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.CreateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.UpdateWifiRelayCommand;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Getter
@Setter(AccessLevel.PRIVATE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString
@Entity
@Table(name = "WIFI_RELAY", schema = "SCHAFFBAR")
class WifiRelay {

    @Id
    private UUID id;

    @NotNull
    @Enumerated(EnumType.STRING)
    private WifiRelayType type;

    @NotBlank
    @Column(unique = true)
    private String ipAddress;

    private String socketName;

    @NotNull
    private Instant createdAt;

    @Version
    private Instant updatedAt;

    // ------------------------------------------------------------------------
    // static constructor

    public static WifiRelay of(CreateWifiRelayCommand command) {
        WifiRelay wifiRelay = new WifiRelay();
        wifiRelay.setId(WifiRelayId.random().getValue());
        wifiRelay.setType(command.type());
        wifiRelay.setIpAddress(command.ipAddress().getValue());
        wifiRelay.setSocketName(command.socketName());
        wifiRelay.setCreatedAt(Instant.now());

        return wifiRelay;
    }

    // ------------------------------------------------------------------------
    // query

    public WifiRelayId getId() {
        return WifiRelayId.of(this.id);
    }

    public IpAddress getIpAddress() {
        return IpAddress.of(this.ipAddress);
    }

    // ------------------------------------------------------------------------
    // command

    public List<SchaffbarEvent> update(UpdateWifiRelayCommand command) {
        setType(command.type());
        setIpAddress(command.ipAddress().getValue());
        setSocketName(command.socketName());

        return List.of(WifiRelayEventFactory.wifiRelayUpdated(this));
    }

}
