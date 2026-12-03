import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'rfidTagId' })
export class RfidTagIdPipe implements PipeTransform {
  transform(id: string): string {
    // groups of four (`04A3 1F9C`) are easier to compare with the print on the tag
    return id.match(/.{1,4}/g)?.join(' ') ?? id;
  }
}
