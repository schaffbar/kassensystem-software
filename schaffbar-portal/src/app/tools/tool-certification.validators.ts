import { required, SchemaPath, validate } from '@angular/forms/signals';

import { startOfDay } from 'date-fns';

// the lower limit of TC-6 as in the backend (`@CertificationDate`): the workshop has certifications only since 2025 –
// an earlier day is a typo (also a typed two-digit year, "12.10.26" is the year 26)
export const CERTIFICATION_DATE_MIN = new Date(2025, 0, 1);

export interface CertificationDateRange {
  min: Date;
  max: Date;
}

// up to today – a function, so it moves with the day
export function certificationDateRange(today = new Date()): CertificationDateRange {
  return { min: CERTIFICATION_DATE_MIN, max: startOfDay(today) };
}

// the datepicker only offers days in the range; this also catches typed ones – compared by the day, not the time
export function validateCertificationDate(path: SchemaPath<Date | null>): void {
  required(path);
  validate(path, ({ value }) => {
    const date = value();
    if (!date) return undefined;

    const { min, max } = certificationDateRange();
    const day = startOfDay(date);
    if (day < min) {
      return { kind: 'certifiedOnTooEarly', message: 'tools.dialogs.createCertifications.errors.certifiedOnTooEarly' };
    }
    if (day > max) {
      return { kind: 'certifiedOnInFuture', message: 'tools.dialogs.createCertifications.errors.certifiedOnInFuture' };
    }
    return undefined;
  });
}
