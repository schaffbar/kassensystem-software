import { formatDate } from '@angular/common';
import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';

import { isSameDay } from 'date-fns';

@Pipe({ name: 'timeWithDay' })
export class TimeWithDayPipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);

  transform(value: Date, today: Date = new Date()): string {
    // a session that began yesterday must not look like one of today
    return formatDate(value, isSameDay(value, today) ? 'shortTime' : 'short', this.locale);
  }
}
