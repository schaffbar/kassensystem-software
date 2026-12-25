import { Pipe, PipeTransform } from '@angular/core';

import { WifiRelayType } from '../shared/models/wifi-relay-type';

@Pipe({ name: 'wifiRelayTypeKey' })
export class WifiRelayTypeKeyPipe implements PipeTransform {
  transform(type: WifiRelayType): string {
    return `wifiRelays.types.${type}`;
  }
}
