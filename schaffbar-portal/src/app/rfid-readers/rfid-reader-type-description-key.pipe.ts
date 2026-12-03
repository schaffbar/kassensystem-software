import { Pipe, PipeTransform } from '@angular/core';

import { RfidReaderType } from '../shared/models/rfid-reader-type';

@Pipe({ name: 'rfidReaderTypeDescriptionKey' })
export class RfidReaderTypeDescriptionKeyPipe implements PipeTransform {
  transform(type: RfidReaderType | null): string {
    return type ? `rfidReaders.typeDescriptions.${type.toLowerCase()}` : 'rfidReaders.typeDescriptions.none';
  }
}
