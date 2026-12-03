import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'orDash' })
export class OrDashPipe implements PipeTransform {
  transform<T>(value: T | null | undefined): T | string {
    return value === null || value === undefined || value === '' ? '–' : value;
  }
}
