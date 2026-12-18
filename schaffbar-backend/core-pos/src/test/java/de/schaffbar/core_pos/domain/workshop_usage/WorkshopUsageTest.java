package de.schaffbar.core_pos.domain.workshop_usage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;

import de.schaffbar.core_pos.shared.billing.BillableDuration;
import de.schaffbar.core_pos.shared.billing.BillingUnit;
import de.schaffbar.core_pos.shared.event.EventType;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.event.payload.WorkshopUsageEventPayload.WorkshopUsageLeftPayload;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;

class WorkshopUsageTest {

    // ------------------------------------------------------------------------
    // of

    @Test
    void of_startsARunningUsage() {
        // given
        CustomerId customerId = CustomerId.random();
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();

        // when
        WorkshopUsage usage = WorkshopUsage.of(customerId, workshopSessionId);

        // then
        assertThat(usage.getId()).isNotNull();
        assertThat(usage.getCustomerId()).isEqualTo(customerId);
        assertThat(usage.getWorkshopSessionId()).isEqualTo(workshopSessionId);
        assertThat(usage.getEntryTime()).isNotNull();
        assertThat(usage.getExitTime()).isNull();
    }

    // ------------------------------------------------------------------------
    // stop

    @Test
    void stop_endsTheUsageAndReturnsTheEvent() {
        // given
        WorkshopUsage usage = givenRunningUsage();

        // when
        List<SchaffbarEvent> events = usage.stop();

        // then
        assertThat(usage.getExitTime()).isAfterOrEqualTo(usage.getEntryTime());

        WorkshopUsageLeftPayload payload = expectSingleEvent(events, EventType.WORKSHOP_USAGE_LEFT, usage) //
                .deserializeAndValidatePayload(WorkshopUsageLeftPayload.class);
        assertThat(payload.id()).isEqualTo(usage.getId());
        assertThat(payload.customerId()).isEqualTo(usage.getCustomerId());
        assertThat(payload.workshopSessionId()).isEqualTo(usage.getWorkshopSessionId());
        assertThat(payload.entryTime()).isEqualTo(usage.getEntryTime());
        assertThat(payload.exitTime()).isEqualTo(usage.getExitTime());
    }

    @Test
    void stop_rejectsAStoppedUsage() {
        // given
        WorkshopUsage usage = givenStoppedUsage();
        Instant exitTime = usage.getExitTime();

        // when
        Throwable thrown = catchThrowable(usage::stop);

        // then
        assertThat(thrown).isInstanceOf(IllegalStateException.class);
        assertThat(usage.getExitTime()).isEqualTo(exitTime);
    }

    // ------------------------------------------------------------------------
    // getBillableDuration

    @Test
    void getBillableDuration_isNullWhileRunning() {
        // given
        WorkshopUsage usage = givenRunningUsage();

        // when
        BillableDuration duration = usage.getBillableDuration();

        // then
        assertThat(duration).isNull();
    }

    @Test
    void getBillableDuration_ofAStoppedUsage_isFromEntryToExitInStartedHours() {
        // given
        WorkshopUsage usage = givenStoppedUsage();

        // when
        BillableDuration duration = usage.getBillableDuration();

        // then
        assertThat(duration).isEqualTo(BillableDuration.between(usage.getEntryTime(), usage.getExitTime(), BillingUnit.HOUR));
    }

    // ------------------------------------------------------------------------
    // getBillableDurationUntil

    @Test
    void getBillableDurationUntil_countsARunningUsageUntilNow() {
        // given
        WorkshopUsage usage = givenRunningUsage();
        Instant now = usage.getEntryTime() //
                .plus(Duration.ofMinutes(13).plusSeconds(1));

        // when
        BillableDuration duration = usage.getBillableDurationUntil(now);

        // then
        assertThat(duration.getMinutes()).isEqualTo(14);
        assertThat(duration.getUnits()).isEqualTo(1);
    }

    @Test
    void getBillableDurationUntil_countsOneUnitPerStartedHour() {
        // given – 1 h 10 min (issue #32)
        WorkshopUsage usage = givenRunningUsage();
        Instant now = usage.getEntryTime() //
                .plus(Duration.ofHours(1).plusMinutes(10));

        // when
        BillableDuration duration = usage.getBillableDurationUntil(now);

        // then
        assertThat(duration.getMinutes()).isEqualTo(70);
        assertThat(duration.getUnits()).isEqualTo(2);
    }

    @Test
    void getBillableDurationUntil_ignoresNowForAFinishedUsage() {
        // given
        WorkshopUsage usage = givenStoppedUsage();

        // when
        BillableDuration duration = usage.getBillableDurationUntil(Instant.now().plus(Duration.ofHours(1)));

        // then
        assertThat(duration).isEqualTo(usage.getBillableDuration());
    }

    // ------------------------------------------------------------------------
    // given

    private WorkshopUsage givenRunningUsage() {
        return WorkshopUsage.of(CustomerId.random(), WorkshopSessionId.random());
    }

    private WorkshopUsage givenStoppedUsage() {
        WorkshopUsage usage = givenRunningUsage();
        usage.stop();

        return usage;
    }

    // ------------------------------------------------------------------------
    // then

    private SchaffbarEvent expectSingleEvent(List<SchaffbarEvent> events, EventType type, WorkshopUsage usage) {
        assertThat(events).hasSize(1);
        SchaffbarEvent event = events.getFirst();
        assertThat(event.getType()).isEqualTo(type);
        assertThat(event.getAggregateId()).isEqualTo(usage.getId().getValue().toString());

        return event;
    }

}
