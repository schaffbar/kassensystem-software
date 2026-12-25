package de.schaffbar.core_pos.shared.util;

import java.util.UUID;

import org.springframework.core.convert.converter.Converter;
import org.springframework.stereotype.Component;

import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Component
public class StringToWifiRelayIdConverter implements Converter<String, WifiRelayId> {

    @Override
    public WifiRelayId convert(String source) {
        return WifiRelayId.of(UUID.fromString(source));
    }

}
