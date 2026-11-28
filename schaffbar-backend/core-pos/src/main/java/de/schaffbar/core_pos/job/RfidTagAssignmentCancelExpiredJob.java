package de.schaffbar.core_pos.job;

import java.time.Instant;
import java.util.concurrent.TimeUnit;

import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import de.schaffbar.core_pos.use_case.RfidTagAssignmentCancelExpired;

@Component
@RequiredArgsConstructor
public class RfidTagAssignmentCancelExpiredJob {

    private final @NonNull RfidTagAssignmentCancelExpired rfidTagAssignmentCancelExpired;

    private final @NonNull RfidTagAssignmentProperties rfidTagAssignmentProperties;

    // TA-13 – a request ends at most one run (a minute) after its timeout
    @Scheduled(fixedRate = 1, timeUnit = TimeUnit.MINUTES)
    public void cancelExpiredRfidTagAssignment() {
        Instant requestedBefore = Instant.now().minus(this.rfidTagAssignmentProperties.waitingTimeout());

        this.rfidTagAssignmentCancelExpired.process(requestedBefore);
    }

}
