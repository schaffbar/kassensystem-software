package de.schaffbar.core_pos.shared.validation;

import static java.util.Objects.isNull;

import java.time.LocalDate;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import de.schaffbar.core_pos.shared.time.WorkshopTime;

public class CertificationDateValidator implements ConstraintValidator<CertificationDate, LocalDate> {

    // the workshop has had certifications only since 2025 – an earlier day is a typo (TC-6)
    private static final LocalDate EARLIEST_CERTIFICATION_DATE = LocalDate.of(2025, 1, 1);

    @Override
    public boolean isValid(LocalDate certificationDate, ConstraintValidatorContext context) {
        if (isNull(certificationDate)) {
            return true;
        }

        return !certificationDate.isBefore(EARLIEST_CERTIFICATION_DATE) && !certificationDate.isAfter(WorkshopTime.today());
    }

}
