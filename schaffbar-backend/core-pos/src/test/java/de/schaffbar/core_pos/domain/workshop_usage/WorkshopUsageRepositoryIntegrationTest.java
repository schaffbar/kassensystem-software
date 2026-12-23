package de.schaffbar.core_pos.domain.workshop_usage;

import static de.schaffbar.core_pos.builder.CommandBuilder.startWorkshopUsageCommand;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.time.Instant;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import de.schaffbar.core_pos.integration.IntegrationTest;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;
import de.schaffbar.core_pos.shared.time.WorkshopTime;

// what only the database shows: the partial unique index of V9 – the service checks WU-1 before, but two check-ins
// at the same time can both pass that check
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
    void countsWorkshopUsagesInTheHalfOpenEntryTimeIntervalAndTheCheckedOutSubset() {
        // given
        CustomerId customerId = CustomerId.random();
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();
        WorkshopUsage first = this.workshopUsageRepository.saveAndFlush(runningWorkshopUsage(customerId, workshopSessionId));
        WorkshopUsage checkedOut = this.workshopUsageRepository.saveAndFlush(runningWorkshopUsage(CustomerId.random(), workshopSessionId));
        checkedOut.stop(WorkshopUsageSource.GATE);
        this.workshopUsageRepository.saveAndFlush(checkedOut);
        Instant entryTimeFromInclusive = first.getEntryTime().isBefore(checkedOut.getEntryTime()) ? first.getEntryTime() : checkedOut.getEntryTime();
        Instant entryTimeUntilExclusive = (first.getEntryTime().isAfter(checkedOut.getEntryTime()) ? first.getEntryTime() : checkedOut.getEntryTime())
                .plusSeconds(1);

        // when
        long totalCount = this.workshopUsageRepository.countDistinctCustomerIdsByEntryTime(entryTimeFromInclusive, entryTimeUntilExclusive);
        long checkedOutCount = this.workshopUsageRepository.countDistinctCheckedOutCustomerIdsByEntryTime(
                entryTimeFromInclusive, entryTimeUntilExclusive);
        long countBeforeFirstEntry = this.workshopUsageRepository.countDistinctCustomerIdsByEntryTime(
                entryTimeFromInclusive.minusSeconds(1), entryTimeFromInclusive);

        // then
        assertThat(totalCount).isEqualTo(2);
        assertThat(checkedOutCount).isEqualTo(1);
        assertThat(countBeforeFirstEntry).isZero();
    }

    @Test
    void countsOnlyEntriesWithinTheBerlinDayHalfOpenInterval() {
        // given
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();
        LocalDate boundaryDay = LocalDate.of(2020, 1, 15);
        Instant entryTimeFromInclusive = boundaryDay.atStartOfDay(WorkshopTime.ZONE).toInstant();
        Instant entryTimeUntilExclusive = boundaryDay.plusDays(1).atStartOfDay(WorkshopTime.ZONE).toInstant();
        WorkshopUsage inside = this.workshopUsageRepository.saveAndFlush(givenWorkshopUsageAt(
                CustomerId.random(), workshopSessionId, entryTimeFromInclusive));
        inside.stop(WorkshopUsageSource.GATE);
        this.workshopUsageRepository.saveAndFlush(inside);
        this.workshopUsageRepository.saveAndFlush(givenWorkshopUsageAt(
                CustomerId.random(), workshopSessionId, entryTimeFromInclusive.minusSeconds(1)));
        this.workshopUsageRepository.saveAndFlush(givenWorkshopUsageAt(
                CustomerId.random(), workshopSessionId, entryTimeUntilExclusive));

        // when
        long totalCount = this.workshopUsageRepository.countDistinctCustomerIdsByEntryTime(
                entryTimeFromInclusive, entryTimeUntilExclusive);
        long checkedOutCount = this.workshopUsageRepository.countDistinctCheckedOutCustomerIdsByEntryTime(
                entryTimeFromInclusive, entryTimeUntilExclusive);

        // then
        assertThat(totalCount).isEqualTo(1);
        assertThat(checkedOutCount).isEqualTo(1);
    }

    @Test
    void countsDistinctCustomersAndKeepsRepeatVisitsWithRunningUsageNotCheckedOut() {
        // given
        LocalDate boundaryDay = LocalDate.of(1998, 1, 16);
        Instant entryTimeFromInclusive = boundaryDay.atStartOfDay(WorkshopTime.ZONE).toInstant();
        Instant entryTimeUntilExclusive = boundaryDay.plusDays(1).atStartOfDay(WorkshopTime.ZONE).toInstant();
        CustomerId repeatCustomerId = CustomerId.random();
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();
        WorkshopUsage firstVisit = this.workshopUsageRepository.saveAndFlush(
                givenWorkshopUsageAt(repeatCustomerId, workshopSessionId, entryTimeFromInclusive));
        firstVisit.stop(WorkshopUsageSource.GATE);
        this.workshopUsageRepository.saveAndFlush(firstVisit);
        this.workshopUsageRepository.saveAndFlush(
                givenWorkshopUsageAt(repeatCustomerId, workshopSessionId, entryTimeFromInclusive.plusSeconds(1)));

        CustomerId checkedOutCustomerId = CustomerId.random();
        WorkshopUsage checkedOut = this.workshopUsageRepository.saveAndFlush(
                givenWorkshopUsageAt(checkedOutCustomerId, workshopSessionId, entryTimeFromInclusive.plusSeconds(2)));
        checkedOut.stop(WorkshopUsageSource.GATE);
        this.workshopUsageRepository.saveAndFlush(checkedOut);

        // when
        long totalCount = this.workshopUsageRepository.countDistinctCustomerIdsByEntryTime(
                entryTimeFromInclusive, entryTimeUntilExclusive);
        long checkedOutCount = this.workshopUsageRepository.countDistinctCheckedOutCustomerIdsByEntryTime(
                entryTimeFromInclusive, entryTimeUntilExclusive);

        // then
        assertThat(totalCount).isEqualTo(2);
        assertThat(checkedOutCount).isEqualTo(1);
    }

    // ------------------------------------------------------------------------
    // given

    private WorkshopUsage givenRunningWorkshopUsage(CustomerId customerId, WorkshopSessionId workshopSessionId) {
        return this.workshopUsageRepository.saveAndFlush(runningWorkshopUsage(customerId, workshopSessionId));
    }

    // ------------------------------------------------------------------------
    // helper

    private WorkshopUsage runningWorkshopUsage(CustomerId customerId, WorkshopSessionId workshopSessionId) {
        return WorkshopUsage.of(startWorkshopUsageCommand().customerId(customerId).workshopSessionId(workshopSessionId).build());
    }

    private WorkshopUsage givenWorkshopUsageAt(CustomerId customerId, WorkshopSessionId workshopSessionId, Instant entryTime) {
        WorkshopUsage workshopUsage = runningWorkshopUsage(customerId, workshopSessionId);
        ReflectionTestUtils.setField(workshopUsage, "entryTime", entryTime);
        return workshopUsage;
    }

}
