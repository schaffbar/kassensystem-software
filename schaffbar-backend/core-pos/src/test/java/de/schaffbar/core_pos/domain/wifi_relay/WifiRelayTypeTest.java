package de.schaffbar.core_pos.domain.wifi_relay;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class WifiRelayTypeTest {

    // WR-4 – the relay is switched by <protocol>://<ipAddress><path><onCommand or offCommand>: the HTTP API of the relay
    @ParameterizedTest
    @CsvSource({ //
            "SHELLY_1, http://192.168.10.42/relay/0?turn=on, http://192.168.10.42/relay/0?turn=off", //
            "SHELLY_2, http://192.168.10.42/relay/0?turn=on, http://192.168.10.42/relay/0?turn=off", //
            "SHELLY_1_GEN3, http://192.168.10.42/rpc/Switch.Set?id=0&on=true, http://192.168.10.42/rpc/Switch.Set?id=0&on=false" //
    })
    void values_areTheHttpApiOfTheRelay(WifiRelayType type, String expectedOnUrl, String expectedOffUrl) {
        // when
        String onUrl = type.getProtocol() + "://192.168.10.42" + type.getPath() + type.getOnCommand();
        String offUrl = type.getProtocol() + "://192.168.10.42" + type.getPath() + type.getOffCommand();

        // then
        assertThat(onUrl).isEqualTo(expectedOnUrl);
        assertThat(offUrl).isEqualTo(expectedOffUrl);
    }

}
