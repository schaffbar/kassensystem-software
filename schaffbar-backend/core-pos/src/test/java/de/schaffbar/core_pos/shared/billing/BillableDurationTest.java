package de.schaffbar.core_pos.shared.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class BillableDurationTest {

    // ------------------------------------------------------------------------
    // getMinutes

    @ParameterizedTest(name = "{0} s -> {1} min")
    @CsvSource({ //
            "0,    0", //
            "1,    1", // each started minute counts
            "59,   1", //
            "60,   1", //
            "61,   2", //
            "359,  6", //
            "360,  6", //
            "361,  7", //
            "3600, 60", //
    })
    void getMinutes_roundsUpToFullMinutes(long seconds, long expectedMinutes) {
        // given
        BillableDuration billableDuration = BillableDuration.of(Duration.ofSeconds(seconds), BillingUnit.SIX_MINUTES);

        // when
        long minutes = billableDuration.getMinutes();

        // then
        assertThat(minutes).isEqualTo(expectedMinutes);
    }

    @Test
    void getMinutes_fractionOfASecond_isIgnored() {
        // given
        BillableDuration billableDuration = BillableDuration.of(Duration.ofSeconds(60, 999_999_999), BillingUnit.SIX_MINUTES);

        // when
        long minutes = billableDuration.getMinutes();

        // then
        assertThat(minutes).isEqualTo(1);
    }

    // ------------------------------------------------------------------------
    // getUnits

    @ParameterizedTest(name = "{0} s -> {1} units")
    @CsvSource({ //
            "0,    0", //
            "1,    1", // 1 started minute -> 1 started unit
            "300,  1", // 5 min
            "360,  1", // exactly 6 min
            "361,  2", // 6 min 1 s -> 7 min -> 2 units
            "720,  2", // exactly 12 min
            "721,  3", //
            "3600, 10", // 1 h
    })
    void getUnits_sixMinutes_countsOneUnitPerStartedSixMinutes(long seconds, long expectedUnits) {
        // given
        BillableDuration billableDuration = BillableDuration.of(Duration.ofSeconds(seconds), BillingUnit.SIX_MINUTES);

        // when
        long units = billableDuration.getUnits();

        // then
        assertThat(units).isEqualTo(expectedUnits);
    }

    @ParameterizedTest(name = "{0} s -> {1} units")
    @CsvSource({ //
            "0,    0", //
            "1,    1", // 1 started minute -> 1 started hour
            "1200, 1", // 20 min
            "3600, 1", // exactly 1 h
            "3601, 2", // 1 h 1 s -> 61 min -> 2 units
            "4200, 2", // 1 h 10 min (issue #32)
            "7200, 2", // exactly 2 h
            "7201, 3", //
    })
    void getUnits_hour_countsOneUnitPerStartedHour(long seconds, long expectedUnits) {
        // given
        BillableDuration billableDuration = BillableDuration.of(Duration.ofSeconds(seconds), BillingUnit.HOUR);

        // when
        long units = billableDuration.getUnits();

        // then
        assertThat(units).isEqualTo(expectedUnits);
    }

    // ------------------------------------------------------------------------
    // between

    @Test
    void between_truncatesStartAndEndToFullSeconds() {
        // given
        Instant start = Instant.parse("2026-10-30T10:00:00.900Z");
        Instant end = Instant.parse("2026-10-30T10:01:00.100Z");

        // when
        BillableDuration billableDuration = BillableDuration.between(start, end, BillingUnit.SIX_MINUTES);

        // then
        assertThat(billableDuration.getDuration()).isEqualTo(Duration.ofSeconds(60));
        assertThat(billableDuration.getMinutes()).isEqualTo(1);
    }

    @Test
    void between_endBeforeStart_isRejectedAsBrokenData() {
        // given
        Instant start = Instant.parse("2026-10-30T10:01:00Z");
        Instant end = Instant.parse("2026-10-30T10:00:00Z");

        // when
        Throwable thrown = catchThrowable(() -> BillableDuration.between(start, end, BillingUnit.SIX_MINUTES));

        // then
        assertThat(thrown).isInstanceOf(IllegalStateException.class);
    }

    // ------------------------------------------------------------------------
    // of

    @Test
    void of_null_isRejected() {
        // when
        Throwable thrown = catchThrowable(() -> BillableDuration.of(null, BillingUnit.SIX_MINUTES));

        // then
        assertThat(thrown).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void of_withoutBillingUnit_isRejected() {
        // when – there is no default unit, the aggregate chooses it (WU-7, TU-13)
        Throwable thrown = catchThrowable(() -> BillableDuration.of(Duration.ofMinutes(1), null));

        // then
        assertThat(thrown).isInstanceOf(IllegalArgumentException.class);
    }

}
