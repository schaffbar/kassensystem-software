package de.schaffbar.core_pos.shared.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

// a certification is dated from 01.01.2025 up to today of the workshop (TC-6) – null is valid, combine with @NotNull
@Documented
@Constraint(validatedBy = CertificationDateValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface CertificationDate {

    String message() default "must lie between 2025-01-01 and today";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

}
