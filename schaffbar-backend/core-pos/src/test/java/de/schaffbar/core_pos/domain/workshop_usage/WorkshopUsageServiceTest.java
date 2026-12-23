package de.schaffbar.core_pos.domain.workshop_usage;

import static de.schaffbar.core_pos.builder.CommandBuilder.startWorkshopUsageCommand;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageCommands.StartWorkshopUsageCommand;
import de.schaffbar.core_pos.shared.billing.BillingTotal;
import de.schaffbar.core_pos.shared.event.EventType;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.event.outbox.OutboxEventStore;
import de.schaffbar.core_pos.shared.event.payload.WorkshopUsageEventPayload.WorkshopUsageEnteredPayload;
import de.schaffbar.core_pos.shared.exception.CustomerAlreadyInWorkshopException;
import de.schaffbar.core_pos.shared.exception.NoRunningWorkshopUsageFoundException;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;

@ExtendWith(MockitoExtension.class)
class WorkshopUsageServiceTest {

    @Mock
    private WorkshopUsageRepository workshopUsageRepository;

    @Mock
    private OutboxEventStore outboxEventStore;

    @Captor
    private ArgumentCaptor<List<SchaffbarEvent>> events;

    @Captor
    private ArgumentCaptor<WorkshopUsage> savedUsage;

    @InjectMocks
    private WorkshopUsageService workshopUsageService;

    // ------------------------------------------------------------------------
    // getWorkshopUsageCount

    @Test
    void getWorkshopUsageCount_returnsDistinctVisitorsInTheEntryInterval() {
        // given
        Instant entryTimeFromInclusive = Instant.parse("2026-12-20T00:00:00Z");
        Instant entryTimeUntilExclusive = entryTimeFromInclusive.plusSeconds(86400);
        givenDistinctVisitorCount(entryTimeFromInclusive, entryTimeUntilExclusive, 12L);

        // when
        long count = this.workshopUsageService.getWorkshopUsageCount(entryTimeFromInclusive, entryTimeUntilExclusive);

        // then
        assertThat(count).isEqualTo(12);
    }

    // ------------------------------------------------------------------------
    // getCheckedOutWorkshopUsageCount

    @Test
    void getCheckedOutWorkshopUsageCount_returnsDistinctVisitorsWithoutRunningUsage() {
        // given
        Instant entryTimeFromInclusive = Instant.parse("2026-12-20T00:00:00Z");
        Instant entryTimeUntilExclusive = entryTimeFromInclusive.plusSeconds(86400);
        givenDistinctCheckedOutVisitorCount(entryTimeFromInclusive, entryTimeUntilExclusive, 7L);

        // when
        long count = this.workshopUsageService.getCheckedOutWorkshopUsageCount(entryTimeFromInclusive, entryTimeUntilExclusive);

        // then
        assertThat(count).isEqualTo(7);
    }

    // ------------------------------------------------------------------------
    // getBillingTotal

    @Test
    void getBillingTotal_addsTheFinishedUsagesOfTheSession() {
        // given – checked out twice
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();
        CustomerId customerId = CustomerId.random();
        WorkshopUsage first = usageOf(customerId, workshopSessionId);
        first.stop(WorkshopUsageSource.GATE);
        WorkshopUsage second = usageOf(customerId, workshopSessionId);
        second.stop(WorkshopUsageSource.GATE);
        givenUsagesOfTheSession(workshopSessionId, first, second);

        // when
        BillingTotal total = this.workshopUsageService.getBillingTotal(workshopSessionId);

        // then
        assertThat(total).isEqualTo(BillingTotal.of(List.of(first.getBillableDuration(), second.getBillableDuration())));
    }

    // a guard against a bug – WorkshopSessionClose checks before that no visit is running (WS-5)
    @Test
    void getBillingTotal_rejectsASessionWithARunningUsage() {
        // given
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();
        givenAFinishedAndARunningUsageOfTheSession(workshopSessionId);

        // when
        Throwable thrown = catchThrowable(() -> this.workshopUsageService.getBillingTotal(workshopSessionId));

        // then
        assertThat(thrown).isInstanceOf(IllegalStateException.class);
    }

    // ------------------------------------------------------------------------
    // getBillingTotalUntil

    @Test
    void getBillingTotalUntil_countsAFinishedUsageUntilItsExitAndTheRunningOneUntilNow() {
        // given – checked out once and checked in again
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();
        List<WorkshopUsage> usages = givenAFinishedAndARunningUsageOfTheSession(workshopSessionId);
        WorkshopUsage finished = usages.getFirst();
        WorkshopUsage running = usages.getLast();
        Instant now = Instant.now().plus(Duration.ofMinutes(13).plusSeconds(1));

        // when
        BillingTotal total = this.workshopUsageService.getBillingTotalUntil(workshopSessionId, now);

        // then – every usage is rounded on its own
        assertThat(total).isEqualTo(BillingTotal.of(List.of(finished.getBillableDuration(), running.getBillableDurationUntil(now))));
        assertThat(running.getBillableDurationUntil(now).getMinutes()).isEqualTo(14);
        assertThat(finished.getBillableDuration().getMinutes()).isLessThanOrEqualTo(1);
    }

    @Test
    void getBillingTotalUntil_countsEveryUsageInStartedHours() {
        // given – the running visit is 1 h 10 min long (issue #32)
        WorkshopSessionId workshopSessionId = WorkshopSessionId.random();
        List<WorkshopUsage> usages = givenAFinishedAndARunningUsageOfTheSession(workshopSessionId);
        WorkshopUsage finished = usages.getFirst();
        WorkshopUsage running = usages.getLast();
        Instant now = running.getEntryTime().plus(Duration.ofHours(1).plusMinutes(10));

        // when
        BillingTotal total = this.workshopUsageService.getBillingTotalUntil(workshopSessionId, now);

        // then – the finished visit lasted at most a second: 0 or 1 unit of its own
        assertThat(total.minutes()).isEqualTo(finished.getBillableDuration().getMinutes() + 70);
        assertThat(total.units()).isEqualTo(finished.getBillableDuration().getUnits() + 2);
    }

    // ------------------------------------------------------------------------
    // startWorkshopUsage

    // WU-10 – the source in the stored usage and in its event
    @ParameterizedTest
    @EnumSource(WorkshopUsageSource.class)
    void startWorkshopUsage_savesTheUsageAndItsEnteredEvent(WorkshopUsageSource entrySource) {
        // given
        CustomerId customerId = givenCustomerNotInTheWorkshop();
        StartWorkshopUsageCommand command = startWorkshopUsageCommand().customerId(customerId).entrySource(entrySource).build();

        // when
        this.workshopUsageService.startWorkshopUsage(command);

        // then
        WorkshopUsage usage = expectSavedUsage();
        assertThat(usage.getEntrySource()).isEqualTo(entrySource);

        WorkshopUsageEnteredPayload payload = expectSavedEvent(EventType.WORKSHOP_USAGE_ENTERED, usage) //
                .deserializeAndValidatePayload(WorkshopUsageEnteredPayload.class);
        assertThat(payload.id()).isEqualTo(usage.getId());
        assertThat(payload.customerId()).isEqualTo(customerId);
        assertThat(payload.workshopSessionId()).isEqualTo(command.workshopSessionId());
        assertThat(payload.entryTime()).isNotNull();
        assertThat(payload.entrySource()).isEqualTo(entrySource);
    }

    @Test
    void startWorkshopUsage_rejectsACustomerInTheWorkshop() {
        // given
        WorkshopUsage running = givenCustomerInTheWorkshop();
        StartWorkshopUsageCommand command = startWorkshopUsageCommand().customerId(running.getCustomerId()).build();

        // when
        Throwable thrown = catchThrowable(() -> this.workshopUsageService.startWorkshopUsage(command));

        // then
        assertThat(thrown) //
                .isInstanceOf(CustomerAlreadyInWorkshopException.class) //
                .hasFieldOrPropertyWithValue("code", CustomerAlreadyInWorkshopException.CODE);
        expectNothingSaved();
    }

    // ------------------------------------------------------------------------
    // stopWorkshopUsage

    // WU-10
    @ParameterizedTest
    @EnumSource(WorkshopUsageSource.class)
    void stopWorkshopUsage_endsTheUsageAndSavesTheEvent(WorkshopUsageSource exitSource) {
        // given
        WorkshopUsage running = givenCustomerInTheWorkshop();

        // when
        this.workshopUsageService.stopWorkshopUsage(running.getCustomerId(), exitSource);

        // then
        assertThat(running.getExitTime()).isNotNull();
        assertThat(running.getExitSource()).isEqualTo(exitSource);
        expectSavedEvent(EventType.WORKSHOP_USAGE_LEFT, running);
    }

    @Test
    void stopWorkshopUsage_rejectsACustomerWhoIsNotInTheWorkshop() {
        // given
        CustomerId customerId = givenCustomerNotInTheWorkshop();

        // when
        Throwable thrown = catchThrowable(() -> this.workshopUsageService.stopWorkshopUsage(customerId, WorkshopUsageSource.PORTAL));

        // then
        assertThat(thrown) //
                .isInstanceOf(NoRunningWorkshopUsageFoundException.class) //
                .hasFieldOrPropertyWithValue("code", NoRunningWorkshopUsageFoundException.CODE);
        expectNoEvent();
    }

    // ------------------------------------------------------------------------
    // given

    private void givenDistinctVisitorCount(Instant entryTimeFromInclusive, Instant entryTimeUntilExclusive, long count) {
        when(this.workshopUsageRepository.countDistinctCustomerIdsByEntryTime(entryTimeFromInclusive, entryTimeUntilExclusive)).thenReturn(count);
    }

    private void givenDistinctCheckedOutVisitorCount(Instant entryTimeFromInclusive, Instant entryTimeUntilExclusive, long count) {
        when(this.workshopUsageRepository.countDistinctCheckedOutCustomerIdsByEntryTime(entryTimeFromInclusive,
                entryTimeUntilExclusive)).thenReturn(count);
    }

    private WorkshopUsage givenCustomerInTheWorkshop() {
        WorkshopUsage running = WorkshopUsage.of(startWorkshopUsageCommand().build());
        when(this.workshopUsageRepository.findByCustomerIdAndExitTimeIsNull(running.getCustomerId())).thenReturn(Optional.of(running));

        return running;
    }

    private CustomerId givenCustomerNotInTheWorkshop() {
        CustomerId customerId = CustomerId.random();
        when(this.workshopUsageRepository.findByCustomerIdAndExitTimeIsNull(customerId)).thenReturn(Optional.empty());

        return customerId;
    }

    private void givenUsagesOfTheSession(WorkshopSessionId workshopSessionId, WorkshopUsage... usages) {
        when(this.workshopUsageRepository.findByWorkshopSessionId(workshopSessionId)).thenReturn(List.of(usages));
    }

    private List<WorkshopUsage> givenAFinishedAndARunningUsageOfTheSession(WorkshopSessionId workshopSessionId) {
        CustomerId customerId = CustomerId.random();
        WorkshopUsage finished = usageOf(customerId, workshopSessionId);
        finished.stop(WorkshopUsageSource.GATE);
        WorkshopUsage running = usageOf(customerId, workshopSessionId);
        List<WorkshopUsage> usages = List.of(finished, running);
        when(this.workshopUsageRepository.findByWorkshopSessionId(workshopSessionId)).thenReturn(usages);

        return usages;
    }

    // ------------------------------------------------------------------------
    // then

    private WorkshopUsage expectSavedUsage() {
        verify(this.workshopUsageRepository).save(this.savedUsage.capture());

        return this.savedUsage.getValue();
    }

    private void expectNothingSaved() {
        verify(this.workshopUsageRepository, never()).save(any());
        expectNoEvent();
    }

    private SchaffbarEvent expectSavedEvent(EventType type, WorkshopUsage usage) {
        verify(this.outboxEventStore).save(this.events.capture());
        assertThat(this.events.getValue()) //
                .singleElement() //
                .satisfies(event -> {
                    assertThat(event.getType()).isEqualTo(type);
                    assertThat(event.getAggregateId()).isEqualTo(usage.getId().getValue().toString());
                });

        return this.events.getValue().getFirst();
    }

    private void expectNoEvent() {
        verifyNoInteractions(this.outboxEventStore);
    }

    // ------------------------------------------------------------------------
    // helper

    private WorkshopUsage usageOf(CustomerId customerId, WorkshopSessionId workshopSessionId) {
        return WorkshopUsage.of(startWorkshopUsageCommand().customerId(customerId).workshopSessionId(workshopSessionId).build());
    }

}
