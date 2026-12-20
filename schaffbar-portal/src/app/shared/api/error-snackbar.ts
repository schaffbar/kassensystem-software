import { HttpContext, HttpContextToken } from '@angular/common/http';

// read by the error interceptor: false turns its snackbar off for every error of the request – only for a dialog that
// stays open and shows every outcome of its own request itself (skill `portal-api`, "Errors from the backend")
export const SHOW_ERROR_SNACKBAR = new HttpContextToken<boolean>(() => true);

export function withoutErrorSnackbar(): { context: HttpContext } {
  return { context: new HttpContext().set(SHOW_ERROR_SNACKBAR, false) };
}
