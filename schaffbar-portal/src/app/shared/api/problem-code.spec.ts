import { HttpErrorResponse } from '@angular/common/http';

import { describe, expect, it } from 'vitest';

import { problemCodeOf } from './problem-code';

describe('problemCodeOf', () => {
  const problem = (body: unknown) => new HttpErrorResponse({ status: 409, error: body });

  it('should return the code of a problem detail', () => {
    expect(problemCodeOf(problem({ status: 409, code: 'CUSTOMER_ALREADY_IN_WORKSHOP' }))).toBe(
      'CUSTOMER_ALREADY_IN_WORKSHOP',
    );
  });

  it('should return null without a code, for a code that is not a problem code and for other errors', () => {
    expect(problemCodeOf(problem({ status: 400 }))).toBeNull();
    expect(problemCodeOf(problem('boom'))).toBeNull();
    expect(problemCodeOf(problem({ code: 'actions.close' }))).toBeNull();
    expect(problemCodeOf(new HttpErrorResponse({ status: 0 }))).toBeNull();
    expect(problemCodeOf(new Error('CUSTOMER_ALREADY_IN_WORKSHOP'))).toBeNull();
  });
});
