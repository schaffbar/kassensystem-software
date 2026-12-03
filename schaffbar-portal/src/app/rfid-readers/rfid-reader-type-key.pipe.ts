import { Pipe, PipeTransform } from '@angular/core';

import { RfidReaderType } from '../shared/models/rfid-reader-type';

@Pipe({ name: 'rfidReaderTypeKey' })
export class RfidReaderTypeKeyPipe implements PipeTransform {
  transform(type: RfidReaderType | null): string {
    return type ? `rfidReaders.types.${type.toLowerCase()}` : 'rfidReaders.types.none';
  }
}
