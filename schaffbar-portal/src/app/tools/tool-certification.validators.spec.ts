import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';

import { addDays, startOfDay, subDays } from 'date-fns';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { certificationDateRange, validateCertificationDate } from './tool-certification.validators';

describe('certificationDateRange', () => {
  it('should start on 01.01.2025 and end today', () => {
    const { min, max } = certificationDateRange(new Date(2026, 11, 19, 14, 5));

    expect(min).toEqual(new Date(2025, 0, 1));
    expect(max).toEqual(new Date(2026, 11, 19));
  });

  it('should move with the day', () => {
    expect(certificationDateRange(new Date(2026, 11, 20, 0, 1)).max).toEqual(new Date(2026, 11, 20));
  });
});

describe('validateCertificationDate', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 19, 14, 5) });
  });

  afterEach(() => vi.useRealTimers());

  function errorKinds(certifiedOn: Date | null): string[] {
    const certificationForm = TestBed.runInInjectionContext(() =>
      form(signal({ certifiedOn }), (schema) => validateCertificationDate(schema.certifiedOn)),
    );
    return certificationForm
      .certifiedOn()
      .errors()
      .map((error) => error.kind);
  }

  it('should accept today, also later in the day, an earlier day and 01.01.2025', () => {
    expect(errorKinds(startOfDay(new Date()))).toEqual([]);
    expect(errorKinds(new Date(2026, 11, 19, 23, 59))).toEqual([]);
    expect(errorKinds(subDays(new Date(), 8))).toEqual([]);
    expect(errorKinds(new Date(2025, 0, 1))).toEqual([]);
  });

  it('should require a day', () => {
    expect(errorKinds(null)).toEqual(['required']);
  });

  it('should reject a day in the future', () => {
    expect(errorKinds(addDays(startOfDay(new Date()), 1))).toEqual(['certifiedOnInFuture']);
  });

  it('should reject a day before 01.01.2025, also a typed two-digit year', () => {
    expect(errorKinds(new Date(2024, 11, 31))).toEqual(['certifiedOnTooEarly']);

    const yearTwentySix = new Date(2026, 9, 12);
    yearTwentySix.setFullYear(26);
    expect(errorKinds(yearTwentySix)).toEqual(['certifiedOnTooEarly']);
  });
});
