package de.schaffbar.core_pos.domain.wifi_relay;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;

// WR-4 – a copy of WlanRelaisType of the tool: both stay until the tool switches over to the WLAN relay (#28)
@Getter
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public enum WifiRelayType {

    SHELLY_1("http", "/relay/0?", "turn=on", "turn=off"), //
    SHELLY_2("http", "/relay/0?", "turn=on", "turn=off"), //
    SHELLY_1_GEN3("http", "/rpc/Switch.Set?", "id=0&on=true", "id=0&on=false");

    // the relay is switched by <protocol>://<ipAddress><path><onCommand or offCommand>
    private final String protocol;

    private final String path;

    private final String onCommand;

    private final String offCommand;

}
