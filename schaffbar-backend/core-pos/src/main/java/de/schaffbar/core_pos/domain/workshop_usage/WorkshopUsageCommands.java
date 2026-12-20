package de.schaffbar.core_pos.domain.workshop_usage;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;

public interface WorkshopUsageCommands {

    @Builder
    @Validated
    record StartWorkshopUsageCommand( //
            @NotNull @Valid CustomerId customerId, //
            @NotNull @Valid WorkshopSessionId workshopSessionId, //
            @NotNull WorkshopUsageSource entrySource //
    ) {}

}
