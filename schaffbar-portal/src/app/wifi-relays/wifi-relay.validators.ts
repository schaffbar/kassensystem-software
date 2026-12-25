import { SchemaPath, validate } from '@angular/forms/signals';

import { isIpAddress, isWifiRelayIpAddressUsed, WifiRelay } from './wifi-relay.model';

// WR-2 – an empty field is left to `required`
export function validateIpAddress(path: SchemaPath<string>): void {
  validate(path, ({ value }) =>
    value() && !isIpAddress(value())
      ? { kind: 'ipAddress', message: 'wifiRelays.dialogs.wifiRelayForm.errors.invalidIpAddress' }
      : undefined,
  );
}

// WR-3 – wifiRelays is read inside the validator, so the check follows the list while the dialog is open; the text is
// the one the backend's 409 shows
export function validateUniqueWifiRelayIpAddress(
  path: SchemaPath<string>,
  wifiRelayId: string | null,
  wifiRelays: () => Pick<WifiRelay, 'id' | 'ipAddress'>[],
): void {
  validate(path, ({ value }) =>
    isWifiRelayIpAddressUsed(value(), wifiRelayId, wifiRelays())
      ? { kind: 'ipAddressUsed', message: 'shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED' }
      : undefined,
  );
}
