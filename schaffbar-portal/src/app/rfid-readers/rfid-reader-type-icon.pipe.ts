import { Pipe, PipeTransform } from '@angular/core';

import { RfidReaderType } from '../shared/models/rfid-reader-type';

const ICONS: Record<RfidReaderType, string> = {
  [RfidReaderType.GateKeeperIn]: 'meeting_room',
  [RfidReaderType.GateKeeperOut]: 'meeting_room',
  [RfidReaderType.RfidTagRegister]: 'sell',
  [RfidReaderType.RfidTagAssigner]: 'sell',
  [RfidReaderType.SwitchBox]: 'electrical_services',
};

@Pipe({ name: 'rfidReaderTypeIcon' })
export class RfidReaderTypeIconPipe implements PipeTransform {
  transform(type: RfidReaderType | null): string {
    return type ? ICONS[type] : 'sensors';
  }
}
