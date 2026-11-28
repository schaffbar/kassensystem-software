package de.schaffbar.core_pos.use_case;

import java.time.Instant;

import jakarta.validation.constraints.NotNull;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.domain.rfid_tag_assignment.RfidTagAssignmentService;
import de.schaffbar.core_pos.shared.cqrs.Command;

@Service
@Validated
@RequiredArgsConstructor
public class RfidTagAssignmentCancelExpired {

    private final @NonNull RfidTagAssignmentService rfidTagAssignmentService;

    @Command
    public void process(@NotNull Instant requestedBefore) {
        this.rfidTagAssignmentService.cancelExpiredRfidTagAssignment(requestedBefore);
    }

}
