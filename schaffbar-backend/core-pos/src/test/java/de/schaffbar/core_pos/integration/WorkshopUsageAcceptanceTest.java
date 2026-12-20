package de.schaffbar.core_pos.integration;

import static de.schaffbar.core_pos.domain.rfid_reader.RfidReaderType.GATE_KEEPER_IN;
import static de.schaffbar.core_pos.domain.rfid_reader.RfidReaderType.GATE_KEEPER_OUT;
import static de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageSource.GATE;
import static de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageSource.PORTAL;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import de.schaffbar.core_pos.builder.RandomValues;
import de.schaffbar.core_pos.domain.tool.CertificationRequirement;
import de.schaffbar.core_pos.integration.fixture.Scenario;
import de.schaffbar.core_pos.integration.fixture.SchaffbarFixture;
import de.schaffbar.core_pos.shared.exception.CustomerAlreadyInWorkshopException;
import de.schaffbar.core_pos.shared.exception.NoOpenWorkshopSessionException;
import de.schaffbar.core_pos.shared.exception.NoRunningWorkshopUsageFoundException;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.MacAddress;
import de.schaffbar.core_pos.shared.id.RfidReaderId;
import de.schaffbar.core_pos.shared.id.ToolId;

// check-in and check-out by staff in the portal (WU-8) under the rules of the gate; the answers at the gate are in
// integration/device/
@IntegrationTest
class WorkshopUsageAcceptanceTest {

    @Autowired
    private SchaffbarFixture fixture;

    @Test
    void wu4_wu8_aCheckInInThePortalStartsTheSessionAndTheNextOneJoinsIt() {
        // given
        CustomerId customerId = this.fixture.given().customer();

        // when
        MvcTestResult result = this.fixture.api().checkIn(customerId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectOpenWorkshopSession(customerId);
        this.fixture.then().expectInTheWorkshop(customerId);

        // when
        result = this.fixture.api().checkOut(customerId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectCheckedOut(customerId);

        // when – back again
        result = this.fixture.api().checkIn(customerId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectVisits(customerId, 2);
        this.fixture.then().expectInTheWorkshop(customerId);
    }

    @Test
    void wu1_wu8_aPersonInTheWorkshopCannotBeCheckedInAgainInThePortal() {
        Scenario scenario = Scenario.randomValues().build();

        // given – just came in at the gate
        CustomerId customerId = this.fixture.given().customerInTheWorkshop(scenario.rfidTagId());

        // when
        MvcTestResult result = this.fixture.api().checkIn(customerId);

        // then
        this.fixture.then().expectProblem(result, HttpStatus.CONFLICT, CustomerAlreadyInWorkshopException.CODE);
        this.fixture.then().expectVisits(customerId, 1);

        // when – after checking out
        this.fixture.then().expectSuccess(this.fixture.api().checkOut(customerId));
        result = this.fixture.api().checkIn(customerId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectVisits(customerId, 2);
    }

    @Test
    void wu2_wu8_aPersonWhoLeftCannotBeCheckedOutAgainInThePortal() {
        // given
        CustomerId customerId = this.fixture.given().customer();
        this.fixture.then().expectSuccess(this.fixture.api().checkIn(customerId));

        // when
        MvcTestResult result = this.fixture.api().checkOut(customerId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectCheckedOut(customerId);

        // when – a second time
        result = this.fixture.api().checkOut(customerId);

        // then
        this.fixture.then().expectProblem(result, HttpStatus.CONFLICT, NoRunningWorkshopUsageFoundException.CODE);
        this.fixture.then().expectVisits(customerId, 1);
    }

    @Test
    void wu9_wu8_aPersonWhoWasNeverCheckedInCannotBeCheckedOutInThePortal() {
        // given
        CustomerId customerId = this.fixture.given().customer();

        // when
        MvcTestResult result = this.fixture.api().checkOut(customerId);

        // then
        this.fixture.then().expectProblem(result, HttpStatus.CONFLICT, NoOpenWorkshopSessionException.CODE);
        this.fixture.then().expectNoOpenWorkshopSession(customerId);

        // when – after checking in
        this.fixture.then().expectSuccess(this.fixture.api().checkIn(customerId));
        result = this.fixture.api().checkOut(customerId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectCheckedOut(customerId);
    }

    @Test
    void wu5_wu8_checkingOutInThePortalSwitchesTheRunningToolsOff() {
        Scenario scenario = Scenario.randomValues().build();
        MacAddress switchBoxMacAddress = RandomValues.macAddress();

        // given
        RfidReaderId switchBox = this.fixture.given().switchBox(switchBoxMacAddress);
        ToolId toolId = this.fixture.given().toolWithSwitchBox(scenario.toolName(), switchBox, CertificationRequirement.YELLOW);
        CustomerId customerId = this.fixture.given().customerInTheWorkshop(scenario.rfidTagId());
        this.fixture.given().toolUsage(scenario.rfidTagId(), switchBoxMacAddress);

        // when
        MvcTestResult result = this.fixture.api().checkOut(customerId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectToolStopped(customerId, toolId);
        this.fixture.then().expectCheckedOut(customerId);
    }

    @Test
    void wu10_aVisitRecordsWhereItWasCheckedInAndOut() {
        Scenario scenario = Scenario.randomValues().build();
        MacAddress gateKeeperIn = scenario.macAddress();
        MacAddress gateKeeperOut = RandomValues.macAddress();

        // given
        this.fixture.given().rfidReader(gateKeeperIn, GATE_KEEPER_IN);
        this.fixture.given().rfidReader(gateKeeperOut, GATE_KEEPER_OUT);
        this.fixture.given().rfidTag(scenario.rfidTagId());
        CustomerId customerId = this.fixture.given().customerInTheWorkshop(scenario.rfidTagId(), gateKeeperIn);

        // when – in at the gate, out in the portal
        MvcTestResult result = this.fixture.api().checkOut(customerId);

        // then
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectLastVisitFrom(customerId, GATE, PORTAL);

        // when – in in the portal
        result = this.fixture.api().checkIn(customerId);

        // then – the running visit has no exit source yet
        this.fixture.then().expectSuccess(result);
        this.fixture.then().expectLastVisitFrom(customerId, PORTAL, null);

        // when – out at the gate
        this.fixture.api().holdRfidTagToReader(scenario.rfidTagId(), gateKeeperOut);

        // then
        this.fixture.then().expectLastVisitFrom(customerId, PORTAL, GATE);
    }

}
