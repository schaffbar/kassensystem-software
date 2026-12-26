package de.schaffbar.core_pos.integration;

import static de.schaffbar.core_pos.domain.wifi_relay.WifiRelayType.SHELLY_1;
import static de.schaffbar.core_pos.domain.wifi_relay.WifiRelayType.SHELLY_1_GEN3;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import de.schaffbar.core_pos.builder.RandomValues;
import de.schaffbar.core_pos.integration.fixture.Scenario;
import de.schaffbar.core_pos.integration.fixture.SchaffbarFixture;
import de.schaffbar.core_pos.shared.exception.WifiRelayIpAddressAlreadyUsedException;
import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

// one test per rule of domain/wifi_relay/README.md that reads the database
@IntegrationTest
class WifiRelayAcceptanceTest {

    @Autowired
    private SchaffbarFixture fixture;

    @Test
    void wr3_anIpAddressBelongsToOneRelayOnly() {
        Scenario scenario = Scenario.randomValues().build();
        IpAddress otherIpAddress = RandomValues.ipAddress();

        // given
        WifiRelayId wifiRelayId = this.fixture.given().wifiRelay(scenario.ipAddress());
        WifiRelayId otherRelay = this.fixture.given().wifiRelay(otherIpAddress);

        // when
        MvcTestResult result = this.fixture.api().createWifiRelay(SHELLY_1, scenario.ipAddress(), null);

        // then
        this.fixture.then().expectProblem(result, HttpStatus.CONFLICT, WifiRelayIpAddressAlreadyUsedException.CODE);
        this.fixture.then().expectWifiRelayCount(scenario.ipAddress(), 1);

        // when
        result = this.fixture.api().updateWifiRelay(otherRelay, SHELLY_1, scenario.ipAddress(), null);

        // then
        this.fixture.then().expectProblem(result, HttpStatus.CONFLICT, WifiRelayIpAddressAlreadyUsedException.CODE);
        this.fixture.then().expectWifiRelay(otherRelay, SHELLY_1_GEN3, otherIpAddress);

        // when – the relay keeps its own address
        result = this.fixture.api().updateWifiRelay(wifiRelayId, SHELLY_1, scenario.ipAddress(), "relay-laser");

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectWifiRelay(wifiRelayId, SHELLY_1, scenario.ipAddress());

        // when – the first relay gives the address up
        this.fixture.then().expectSuccess(this.fixture.api().updateWifiRelay(wifiRelayId, SHELLY_1, RandomValues.ipAddress(), null));
        result = this.fixture.api().updateWifiRelay(otherRelay, SHELLY_1, scenario.ipAddress(), null);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectWifiRelay(otherRelay, SHELLY_1, scenario.ipAddress());
    }

    @Test
    void wr3_theIpAddressIsNotComparedWithTheRelayOfATool() {
        Scenario scenario = Scenario.randomValues().build();

        // given – the old relay fields of the tool, until the tool switches over (WR-3, "Why")
        this.fixture.given().toolWithWlanRelais(scenario.toolName(), scenario.ipAddress());

        // when
        MvcTestResult result = this.fixture.api().createWifiRelay(SHELLY_1_GEN3, scenario.ipAddress(), null);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectWifiRelayCount(scenario.ipAddress(), 1);
    }

    // only the forced side: the delete without force calls the relay at its real address (no mock in an integration
    // test) – it is proven in WifiRelayDeleteTest with a mocked client (skill backend-testing, "A client of a device")
    @Test
    void wr8_aRelayDeletedWithoutSwitchingOffIsDeletedWithoutCallingIt() {
        Scenario scenario = Scenario.randomValues().build();

        // given
        WifiRelayId wifiRelayId = this.fixture.given().wifiRelay(scenario.ipAddress());
        this.fixture.then().expectWifiRelay(wifiRelayId, SHELLY_1_GEN3, scenario.ipAddress());

        // when – „Trotzdem löschen“: the relay is not called, its random address is never asked
        MvcTestResult result = this.fixture.api().deleteWifiRelayWithoutSwitchingOff(wifiRelayId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectNoWifiRelay(wifiRelayId);
    }

}
