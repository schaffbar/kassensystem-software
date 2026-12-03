import { maxLength, minLength, required, SchemaPath, validate } from '@angular/forms/signals';

import { endOfYear, startOfYear, subYears } from 'date-fns';

export interface DateRange {
  min: Date;
  max: Date;
}

// a customer is at most 100 years old and was born before the current year
export function dateOfBirthRange(today = new Date()): DateRange {
  return { min: startOfYear(subYears(today, 100)), max: endOfYear(subYears(today, 1)) };
}

export const POSTAL_CODE_LENGTH = 5;

// the datepicker only offers dates in the range; this also catches typed ones ("31.01.90" is the year 90)
export function validateDateOfBirth(path: SchemaPath<Date | null>): void {
  required(path);
  validate(path, ({ value }) => {
    const date = value();
    if (!date) return undefined;
    const { min, max } = dateOfBirthRange();
    return date < min || date > max ? { kind: 'dateOfBirthOutOfRange' } : undefined;
  });
}

export function validatePostalCode(path: SchemaPath<string>): void {
  required(path);
  minLength(path, POSTAL_CODE_LENGTH);
  maxLength(path, POSTAL_CODE_LENGTH);
}
