import { HttpErrorResponse } from '@angular/common/http';

// the stable `code` of a problem detail (RFC 9457) the backend sends for a rejected rule – null for any other error
export function problemCodeOf(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }

  const body: unknown = error.error;
  const code = typeof body === 'object' && body !== null && 'code' in body ? body.code : null;

  return typeof code === 'string' && /^[A-Z][A-Z_]*$/.test(code) ? code : null;
}
