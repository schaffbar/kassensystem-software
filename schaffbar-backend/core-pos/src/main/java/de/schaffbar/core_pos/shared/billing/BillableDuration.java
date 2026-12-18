package de.schaffbar.core_pos.shared.billing;

import static java.util.Objects.isNull;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import lombok.Value;

/**
 * Billing rule for workshop and tool usages (WU-7, TU-13): the duration is rounded up to full minutes, each started
 * unit is billed. The length of a unit is given by the aggregate whose usage it is – there is no default.
 */
@Value
public class BillableDuration {

    private static final long SECONDS_PER_MINUTE = 60;

    Duration duration;

    BillingUnit billingUnit;

    private BillableDuration(Duration duration, BillingUnit billingUnit) {
        if (isNull(duration)) {
            throw new IllegalArgumentException("Billable duration must not be null");
        }
        if (isNull(billingUnit)) {
            throw new IllegalArgumentException("Billing unit must not be null");
        }
        // the times come from the stored usage, not from a request: an end before the start is broken data
        if (duration.isNegative()) {
            throw new IllegalStateException("Billable duration must not be negative: " + duration);
        }
        this.duration = duration;
        this.billingUnit = billingUnit;
    }

    public static BillableDuration of(Duration duration, BillingUnit billingUnit) {
        return new BillableDuration(duration, billingUnit);
    }

    public static BillableDuration between(Instant start, Instant end, BillingUnit billingUnit) {
        return of(Duration.between(start.truncatedTo(ChronoUnit.SECONDS), end.truncatedTo(ChronoUnit.SECONDS)), billingUnit);
    }

    public long getMinutes() {
        return Math.ceilDiv(this.duration.getSeconds(), SECONDS_PER_MINUTE);
    }

    public long getUnits() {
        return Math.ceilDiv(getMinutes(), this.billingUnit.getMinutes());
    }

}
