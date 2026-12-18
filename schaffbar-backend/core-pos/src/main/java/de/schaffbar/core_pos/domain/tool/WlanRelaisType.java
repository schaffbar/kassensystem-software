package de.schaffbar.core_pos.domain.tool;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public enum WlanRelaisType {

    SHELLY_1("http", "/relay/0?", "turn=on", "turn=off"), //
    SHELLY_2("http", "/relay/0?", "turn=on", "turn=off"), //
    SHELLY_1_GEN3("http", "/rpc/Switch.Set?", "id=0&on=true", "id=0&on=false");

    // the switch box calls <protocol>://<ipAddress><path><onCommand or offCommand>
    private final String protocol;

    private final String path;

    private final String onCommand;

    private final String offCommand;

}
