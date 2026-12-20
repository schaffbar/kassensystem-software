import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import { Observable } from 'rxjs';

import { API_URL } from '../api-url';
import { withoutErrorSnackbar } from '../error-snackbar';

const WORKSHOP_USAGES_API_URL = `${API_URL}/workshop-usages`;

@Service()
export class WorkshopUsagesApiService {
  private readonly http = inject(HttpClient);

  // --------------------------------------------------------------------------
  // commands

  // both: the dialogs "Einchecken" / "Auschecken" stay open and show every outcome themselves – no snackbar on top
  checkInCustomer(customerId: string): Observable<void> {
    return this.http.put<void>(`${WORKSHOP_USAGES_API_URL}/${customerId}/check-in`, {}, withoutErrorSnackbar());
  }

  checkOutCustomer(customerId: string): Observable<void> {
    return this.http.put<void>(`${WORKSHOP_USAGES_API_URL}/${customerId}/check-out`, {}, withoutErrorSnackbar());
  }
}
