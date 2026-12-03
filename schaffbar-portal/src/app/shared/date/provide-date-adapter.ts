import { Provider } from '@angular/core';
import { provideDateFnsAdapter } from '@angular/material-date-fns-adapter';

import { MAT_DATE_LOCALE } from '@angular/material/core';

import { de } from 'date-fns/locale';

export function provideDateAdapter(): Provider[] {
  // shows dd.MM.yyyy and parses typed dates like "31.01.1990", "31.1.1990" or "1.2.1990"
  return [provideDateFnsAdapter(), { provide: MAT_DATE_LOCALE, useValue: de }];
}
