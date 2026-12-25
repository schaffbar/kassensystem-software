import { WifiRelayType } from '../shared/models/wifi-relay-type';

export interface WifiRelay {
  id: string;
  type: WifiRelayType;
  ipAddress: string;
  socketName: string | null;
  createdAt: Date;
}

// ----------------------------------------------------------------------------
// list

// numerically per octet, so 192.168.10.9 comes before 192.168.10.31; the backend accepts only addresses in this form
export function compareIpAddresses(a: string, b: string): number {
  const octetsA = a.split('.').map(Number);
  const octetsB = b.split('.').map(Number);
  for (let i = 0; i < Math.max(octetsA.length, octetsB.length); i++) {
    const difference = (octetsA[i] ?? -1) - (octetsB[i] ?? -1);
    if (difference !== 0) return difference;
  }
  return 0;
}

// ----------------------------------------------------------------------------
// IP address

// WR-2, the form of the backend's `IpAddress`: four decimal octets 0–255, no leading zero, nothing around them – so an
// address has exactly one spelling, which is what WR-3 compares
const IP_ADDRESS_PATTERN = /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]\d|\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]\d|\d)$/;

export function isIpAddress(value: string): boolean {
  return IP_ADDRESS_PATTERN.test(value);
}

// WR-3: one IP address, one relay – the relay itself (wifiRelayId, null for a new one) keeps its own address. Compared
// as text like the backend: an address has only one accepted spelling
export function isWifiRelayIpAddressUsed(
  ipAddress: string,
  wifiRelayId: string | null,
  wifiRelays: Pick<WifiRelay, 'id' | 'ipAddress'>[],
): boolean {
  return wifiRelays.some((wifiRelay) => wifiRelay.id !== wifiRelayId && wifiRelay.ipAddress === ipAddress);
}

// ----------------------------------------------------------------------------
// commands of the type

// WR-4: the URLs that switch the relay follow from its type – the same templates as the backend's `WifiRelayType`
export interface WifiRelayCommands {
  on: string;
  off: string;
}

const COMMAND_TEMPLATES: Record<WifiRelayType, { path: string; on: string; off: string }> = {
  [WifiRelayType.Shelly1]: { path: '/relay/0?', on: 'turn=on', off: 'turn=off' },
  [WifiRelayType.Shelly2]: { path: '/relay/0?', on: 'turn=on', off: 'turn=off' },
  [WifiRelayType.Shelly1Gen3]: { path: '/rpc/Switch.Set?', on: 'id=0&on=true', off: 'id=0&on=false' },
};

export function wifiRelayCommands(type: WifiRelayType, ipAddress: string): WifiRelayCommands {
  const template = COMMAND_TEMPLATES[type];
  const base = `http://${ipAddress}${template.path}`;
  return { on: `${base}${template.on}`, off: `${base}${template.off}` };
}

// ----------------------------------------------------------------------------
// commands

export interface CreateWifiRelayCommand {
  type: WifiRelayType;
  ipAddress: string;
  socketName?: string;
}

export interface UpdateWifiRelayCommand {
  wifiRelayId: string;
  type: WifiRelayType;
  ipAddress: string;
  socketName?: string;
}
