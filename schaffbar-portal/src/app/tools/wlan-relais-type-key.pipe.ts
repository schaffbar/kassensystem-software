import { Pipe, PipeTransform } from '@angular/core';

import { WlanRelaisType } from '../shared/models/wlan-relais-type';

@Pipe({ name: 'wlanRelaisTypeKey' })
export class WlanRelaisTypeKeyPipe implements PipeTransform {
  transform(type: WlanRelaisType | null): string | null {
    // null for a tool without relais, so `orDash` shows a dash
    return type ? `tools.wlanRelaisTypes.${type}` : null;
  }
}
