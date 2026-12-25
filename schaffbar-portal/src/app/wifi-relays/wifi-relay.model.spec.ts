import { describe, expect, it } from 'vitest';

import { WifiRelayType } from '../shared/models/wifi-relay-type';
import { compareIpAddresses, isIpAddress, isWifiRelayIpAddressUsed, wifiRelayCommands } from './wifi-relay.model';

describe('wifi-relay.model', () => {
  describe('compareIpAddresses', () => {
    it('should order the addresses numerically per octet', () => {
      const ipAddresses = ['192.168.10.31', '192.168.2.1', '192.168.10.9', '10.0.0.1', '192.168.10.100'];

      expect([...ipAddresses].sort(compareIpAddresses)).toEqual([
        '10.0.0.1',
        '192.168.2.1',
        '192.168.10.9',
        '192.168.10.31',
        '192.168.10.100',
      ]);
    });

    it('should treat equal addresses as equal', () => {
      expect(compareIpAddresses('192.168.10.42', '192.168.10.42')).toBe(0);
    });
  });

  describe('isIpAddress (WR-2)', () => {
    it.each(['192.168.10.42', '0.0.0.0', '255.255.255.255', '10.0.100.9'])('should accept %s', (ipAddress) => {
      expect(isIpAddress(ipAddress)).toBe(true);
    });

    it.each([
      ['a leading zero', '192.168.010.42'],
      ['a single zero with a leading zero', '192.168.00.42'],
      ['an octet above 255', '192.168.10.256'],
      ['three octets', '192.168.10'],
      ['five octets', '192.168.10.42.1'],
      ['a space around it', ' 192.168.10.42'],
      ['a sign', '192.168.10.+4'],
      ['letters', '192.168.10.ab'],
      ['an empty octet', '192.168..42'],
      ['nothing', ''],
    ])('should reject %s', (_, ipAddress) => {
      expect(isIpAddress(ipAddress)).toBe(false);
    });
  });

  describe('isWifiRelayIpAddressUsed (WR-3)', () => {
    const wifiRelays = [
      { id: 'relay-1', ipAddress: '192.168.10.41' },
      { id: 'relay-2', ipAddress: '192.168.10.42' },
    ];

    it('should find the address of another relay', () => {
      expect(isWifiRelayIpAddressUsed('192.168.10.42', 'relay-1', wifiRelays)).toBe(true);
      expect(isWifiRelayIpAddressUsed('192.168.10.42', null, wifiRelays)).toBe(true);
    });

    it('should let a relay keep its own address', () => {
      expect(isWifiRelayIpAddressUsed('192.168.10.42', 'relay-2', wifiRelays)).toBe(false);
    });

    it('should accept a free address', () => {
      expect(isWifiRelayIpAddressUsed('192.168.10.43', null, wifiRelays)).toBe(false);
    });
  });

  describe('wifiRelayCommands (WR-4)', () => {
    it('should switch a Shelly 1 and a Shelly 2 over /relay/0', () => {
      const expected = {
        on: 'http://192.168.10.42/relay/0?turn=on',
        off: 'http://192.168.10.42/relay/0?turn=off',
      };

      expect(wifiRelayCommands(WifiRelayType.Shelly1, '192.168.10.42')).toEqual(expected);
      expect(wifiRelayCommands(WifiRelayType.Shelly2, '192.168.10.42')).toEqual(expected);
    });

    it('should switch a Shelly 1 Gen3 over the RPC API', () => {
      expect(wifiRelayCommands(WifiRelayType.Shelly1Gen3, '192.168.10.42')).toEqual({
        on: 'http://192.168.10.42/rpc/Switch.Set?id=0&on=true',
        off: 'http://192.168.10.42/rpc/Switch.Set?id=0&on=false',
      });
    });
  });
});
