package de.schaffbar.core_pos.job;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import de.schaffbar.core_pos.use_case.RfidTagAssignmentCancelExpired;

@ExtendWith(MockitoExtension.class)
class RfidTagAssignmentCancelExpiredJobTest {

    @Mock
    private RfidTagAssignmentCancelExpired rfidTagAssignmentCancelExpired;

    @Captor
    private ArgumentCaptor<Instant> requestedBefore;

    @Test
    void cancelExpiredRfidTagAssignment_cancelsWhatWasRequestedBeforeNowMinusTheTimeout() {
        // given
        Duration waitingTimeout = Duration.ofMinutes(10);
        RfidTagAssignmentProperties properties = new RfidTagAssignmentProperties(waitingTimeout);
        RfidTagAssignmentCancelExpiredJob job = new RfidTagAssignmentCancelExpiredJob(this.rfidTagAssignmentCancelExpired, properties);
        Instant before = Instant.now();

        // when
        job.cancelExpiredRfidTagAssignment();

        // then
        Instant requestedBefore = expectCancelExpiredCalled();
        assertThat(requestedBefore).isBetween(before.minus(waitingTimeout), Instant.now().minus(waitingTimeout));
    }

    // ------------------------------------------------------------------------
    // then

    private Instant expectCancelExpiredCalled() {
        verify(this.rfidTagAssignmentCancelExpired).process(this.requestedBefore.capture());

        return this.requestedBefore.getValue();
    }

}
