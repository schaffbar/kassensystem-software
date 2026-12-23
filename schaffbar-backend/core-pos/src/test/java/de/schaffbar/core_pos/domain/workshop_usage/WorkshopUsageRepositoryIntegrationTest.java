package de.schaffbar.core_pos.domain.workshop_usage;

import static de.schaffbar.core_pos.builder.CommandBuilder.startWorkshopUsageCommand;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import de.schaffbar.core_pos.integration.IntegrationTest;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;

// what only the database shows: the partial unique index of V9 – the service checks WU-1 before, but two check-ins
// at the same time can both pass that check; and the bounds of the derived query for the usages of a day
@IntegrationTest
class WorkshopUsageRepositoryIntegrationTest {

    @Autowired
    private WorkshopUsageRepository workshopUsageRepository;

    @Test
    void aCustomerHasAtMostOneRunningWorkshopUsage() {
        // given
        CustomerId customerId = CustomerId.random();
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();
        WorkshopUsage running = givenRunningWorkshopUsage(customerId, workshopSessionId);

        // when
        Throwable thrown = catchThrowable(() -> this.workshopUsageRepository.saveAndFlush(runningWorkshopUsage(customerId, workshopSessionId)));

        // then
        assertThat(thrown).isInstanceOf(DataIntegrityViolationException.class);

        // when – after checking out
        running.stop(WorkshopUsageSource.GATE);
        this.workshopUsageRepository.saveAndFlush(running);
        WorkshopUsage next = this.workshopUsageRepository.saveAndFlush(runningWorkshopUsage(customerId, workshopSessionId));

        // then
        assertThat(this.workshopUsageRepository.findById(next.getId().getValue())).isPresent();
    }

    @Test
    void findByEntryTimeGreaterThanEqualAndEntryTimeLessThan_findsTheEntriesFromInclusiveUntilExclusive() {
        // given
        Instant from = Instant.now().minus(Duration.ofDays(1)).truncatedTo(ChronoUnit.SECONDS);
        Instant until = from.plus(Duration.ofHours(1));
        WorkshopUsage beforeFrom = givenFinishedWorkshopUsageEnteredAt(from.minusSeconds(1));
        WorkshopUsage atFrom = givenFinishedWorkshopUsageEnteredAt(from);
        WorkshopUsage beforeUntil = givenFinishedWorkshopUsageEnteredAt(until.minusSeconds(1));
        WorkshopUsage atUntil = givenFinishedWorkshopUsageEnteredAt(until);

        // when
        List<WorkshopUsage> usages = this.workshopUsageRepository.findByEntryTimeGreaterThanEqualAndEntryTimeLessThan(from, until);

        // then – other tests share the database, so only the usages of this test are checked
        assertThat(usages) //
                .extracting(WorkshopUsage::getId) //
                .contains(atFrom.getId(), beforeUntil.getId()) //
                .doesNotContain(beforeFrom.getId(), atUntil.getId());
    }

    // ------------------------------------------------------------------------
    // given

    private WorkshopUsage givenRunningWorkshopUsage(CustomerId customerId, WorkshopSessionId workshopSessionId) {
        return this.workshopUsageRepository.saveAndFlush(runningWorkshopUsage(customerId, workshopSessionId));
    }

    // of(…) always enters now – the entry time is set afterwards, the entity has no command for it
    private WorkshopUsage givenFinishedWorkshopUsageEnteredAt(Instant entryTime) {
        WorkshopUsage usage = runningWorkshopUsage(CustomerId.random(), WorkshopSessionId.random());
        ReflectionTestUtils.setField(usage, "entryTime", entryTime);
        usage.stop(WorkshopUsageSource.GATE);

        return this.workshopUsageRepository.saveAndFlush(usage);
    }

    // ------------------------------------------------------------------------
    // helper

    private WorkshopUsage runningWorkshopUsage(CustomerId customerId, WorkshopSessionId workshopSessionId) {
        return WorkshopUsage.of(startWorkshopUsageCommand().customerId(customerId).workshopSessionId(workshopSessionId).build());
    }

}
