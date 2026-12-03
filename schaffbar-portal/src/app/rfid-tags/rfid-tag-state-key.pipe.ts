import { Pipe, PipeTransform } from '@angular/core';

import { RfidTagState } from './rfid-tag.model';

@Pipe({ name: 'rfidTagStateKey' })
export class RfidTagStateKeyPipe implements PipeTransform {
  transform(state: RfidTagState): string {
    return `rfidTags.states.${state}`;
  }
}
