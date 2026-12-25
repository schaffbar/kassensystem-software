package de.schaffbar.core_pos.shared.id;

import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import lombok.Value;

import de.schaffbar.core_pos.shared.id.ValueObjectAssert.ValueObjectName;

@Value(staticConstructor = "of")
public class WifiRelayId implements ValueObject<WifiRelayId> {

    @JsonValue
    UUID value;

    @JsonCreator
    private WifiRelayId(UUID id) {
        ValueObjectAssert.notNull(id, ValueObjectName.WIFI_RELAY_ID);
        this.value = id;
    }

    public static WifiRelayId random() {
        return WifiRelayId.of(UUID.randomUUID());
    }

}
