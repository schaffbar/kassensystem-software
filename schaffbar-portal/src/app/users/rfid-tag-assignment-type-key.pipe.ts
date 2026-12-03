import { Pipe, PipeTransform } from '@angular/core';

import { RfidTagAssignmentType } from '../shared/models/rfid-tag-assignment-type';

@Pipe({ name: 'rfidTagAssignmentTypeKey' })
export class RfidTagAssignmentTypeKeyPipe implements PipeTransform {
  transform(type: RfidTagAssignmentType): string {
    return `users.chips.userDetails.rfidTags.${type.toLowerCase()}`;
  }
}
