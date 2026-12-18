package de.schaffbar.core_pos.domain.tool_usage;

import static java.util.Objects.isNull;
import static java.util.Objects.nonNull;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import jakarta.validation.constraints.NotNull;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

import de.schaffbar.core_pos.domain.tool_usage.ToolUsageCommands.StartToolUsageCommand;
import de.schaffbar.core_pos.shared.billing.BillableDuration;
import de.schaffbar.core_pos.shared.billing.BillingUnit;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.id.CustomerId;
import de.schaffbar.core_pos.shared.id.ToolId;
import de.schaffbar.core_pos.shared.id.ToolUsageId;
import de.schaffbar.core_pos.shared.id.WorkshopSessionId;

@Getter
@Setter(AccessLevel.PRIVATE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString
@Entity
@Table(name = "TOOL_USAGE", schema = "SCHAFFBAR")
class ToolUsage {

    // a tool bills per started 6 minutes (TU-13)
    private static final BillingUnit BILLING_UNIT = BillingUnit.SIX_MINUTES;

    @Id
    private UUID id;

    @NotNull
    private UUID customerId;

    @NotNull
    private UUID toolId;

    @NotNull
    private UUID workshopSessionId;

    @NotNull
    private Instant startTime;

    private Instant endTime;

    @Version
    private Instant updatedAt;

    // ------------------------------------------------------------------------
    // static constructor

    public static ToolUsage of(StartToolUsageCommand command) {
        ToolUsage toolUsage = new ToolUsage();
        toolUsage.setId(ToolUsageId.random().getValue());
        toolUsage.setCustomerId(command.customerId().getValue());
        toolUsage.setToolId(command.toolId().getValue());
        toolUsage.setWorkshopSessionId(command.workshopSessionId().getValue());
        toolUsage.setStartTime(Instant.now());

        return toolUsage;
    }

    // ------------------------------------------------------------------------
    // query

    public ToolUsageId getId() {
        return ToolUsageId.of(this.id);
    }

    public CustomerId getCustomerId() {
        return CustomerId.of(this.customerId);
    }

    public ToolId getToolId() {
        return ToolId.of(this.toolId);
    }

    public WorkshopSessionId getWorkshopSessionId() {
        return WorkshopSessionId.of(this.workshopSessionId);
    }

    public BillableDuration getBillableDuration() {
        return isNull(this.endTime) ? null : BillableDuration.between(this.startTime, this.endTime, BILLING_UNIT);
    }

    public BillableDuration getBillableDurationUntil(Instant now) {
        return BillableDuration.between(this.startTime, nonNull(this.endTime) ? this.endTime : now, BILLING_UNIT);
    }

    // ------------------------------------------------------------------------
    // command

    public List<SchaffbarEvent> stop() {
        // the service finds only a running usage (TU-12, TU-4)
        if (nonNull(this.endTime)) {
            throw new IllegalStateException("Tool usage [id: " + this.id + "] has already been stopped");
        }

        this.setEndTime(Instant.now());

        return List.of(ToolUsageEventFactory.toolUsageStopped(this));
    }

}
