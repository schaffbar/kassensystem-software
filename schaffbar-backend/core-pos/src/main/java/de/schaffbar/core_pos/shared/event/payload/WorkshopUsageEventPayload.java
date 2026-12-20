package de.schaffbar.core_pos.shared.event.payload;

import java.time.Instant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import de.schaffbar.core_pos.domain.workshop_usage.WorkshopUsageSource;
import de.schaffbar.core_pos.shared.event.EventPayload;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;
import de.schaffbar.core_pos.shared.id.WorkshopUsageId;

public interface WorkshopUsageEventPayload extends EventPayload {

    record WorkshopUsageEnteredPayload( //
            @Valid @NotNull WorkshopUsageId id, //
            @Valid @NotNull CustomerId customerId, //
            @Valid @NotNull WorkshopSessionId workshopSessionId, //
            @NotNull Instant entryTime, //
            @NotNull WorkshopUsageSource entrySource //
    ) implements WorkshopUsageEventPayload {}

    record WorkshopUsageLeftPayload( //
            @Valid @NotNull WorkshopUsageId id, //
            @Valid @NotNull CustomerId customerId, //
            @Valid @NotNull WorkshopSessionId workshopSessionId, //
            @NotNull Instant entryTime, //
            @NotNull Instant exitTime, //
            @NotNull WorkshopUsageSource entrySource, //
            @NotNull WorkshopUsageSource exitSource //
    ) implements WorkshopUsageEventPayload {}

}
