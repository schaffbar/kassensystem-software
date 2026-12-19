package de.schaffbar.core_pos.shared.validation;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import de.schaffbar.core_pos.shared.time.WorkshopTime;

class CertificationDateValidatorTest {

    @Test
    void isValid_today_isAccepted() {
        // given
        LocalDate certifiedOn = WorkshopTime.today();

        // when
        boolean valid = isValid(certifiedOn);

        // then
        assertThat(valid).isTrue();
    }

    @Test
    void isValid_yesterday_isAccepted() {
        // given
        LocalDate certifiedOn = WorkshopTime.today().minusDays(1);

        // when
        boolean valid = isValid(certifiedOn);

        // then
        assertThat(valid).isTrue();
    }

    @Test
    void isValid_tomorrow_isRejected() {
        // given
        LocalDate certifiedOn = WorkshopTime.today().plusDays(1);

        // when
        boolean valid = isValid(certifiedOn);

        // then
        assertThat(valid).isFalse();
    }

    @Test
    void isValid_firstDayOf2025_isAccepted() {
        // given
        LocalDate certifiedOn = LocalDate.of(2025, 1, 1);

        // when
        boolean valid = isValid(certifiedOn);

        // then
        assertThat(valid).isTrue();
    }

    @Test
    void isValid_lastDayOf2024_isRejected() {
        // given
        LocalDate certifiedOn = LocalDate.of(2024, 12, 31);

        // when
        boolean valid = isValid(certifiedOn);

        // then
        assertThat(valid).isFalse();
    }

    // „12.10.26“ typed in the German datepicker is the year 0026
    @Test
    void isValid_aTwoDigitYear_isRejected() {
        // given
        LocalDate certifiedOn = LocalDate.of(26, 10, 12);

        // when
        boolean valid = isValid(certifiedOn);

        // then
        assertThat(valid).isFalse();
    }

    // a missing date is for @NotNull to reject, not for this constraint
    @Test
    void isValid_null_isAccepted() {
        // when
        boolean valid = isValid(null);

        // then
        assertThat(valid).isTrue();
    }

    // ------------------------------------------------------------------------
    // when

    private static boolean isValid(LocalDate certifiedOn) {
        return new CertificationDateValidator().isValid(certifiedOn, null);
    }

}
