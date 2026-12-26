import { describe, expect, it } from 'vitest';

import { WifiRelayState } from '../shared/models/wifi-relay-state';
import { WifiRelayType } from '../shared/models/wifi-relay-type';
import {
  canSwitchOffWifiRelay,
  compareIpAddresses,
  currentWifiRelayState,
  isIpAddress,
  isWifiRelayIpAddressUsed,
  toFailedWifiRelayResult,
  wifiRelayCommands,
  WifiRelayConnectionTest,
  wifiRelayOutput,
  WifiRelayStateReading,
  wifiRelayStateUrl,
} from './wifi-relay.model';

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
    it('should switch a Shelly 1 over /relay/0', () => {
      const expected = {
        on: 'http://192.168.10.42/relay/0?turn=on',
        off: 'http://192.168.10.42/relay/0?turn=off',
      };

      expect(wifiRelayCommands(WifiRelayType.Shelly1, '192.168.10.42')).toEqual(expected);
    });

    it('should switch a Shelly 1 Gen3 over the RPC API', () => {
      expect(wifiRelayCommands(WifiRelayType.Shelly1Gen3, '192.168.10.42')).toEqual({
        on: 'http://192.168.10.42/rpc/Switch.Set?id=0&on=true',
        off: 'http://192.168.10.42/rpc/Switch.Set?id=0&on=false',
      });
    });
  });

  describe('wifiRelayStateUrl', () => {
    it('should ask a Shelly 1 at /relay/0', () => {
      expect(wifiRelayStateUrl(WifiRelayType.Shelly1, '172.28.10.11')).toBe('http://172.28.10.11/relay/0');
    });

    it('should ask a Shelly 1 Gen3 over the RPC API', () => {
      expect(wifiRelayStateUrl(WifiRelayType.Shelly1Gen3, '172.28.10.10')).toBe(
        'http://172.28.10.10/rpc/Switch.GetStatus?id=0',
      );
    });
  });

  describe('wifiRelayOutput', () => {
    it('should call the output of a Gen1 relay "relay" and of a Gen3 relay "switch"', () => {
      expect(wifiRelayOutput(WifiRelayType.Shelly1)).toBe('relay');
      expect(wifiRelayOutput(WifiRelayType.Shelly1Gen3)).toBe('switch');
    });
  });

  describe('currentWifiRelayState', () => {
    const at = (minutes: number) => new Date(2026, 11, 26, 15, minutes);
    const reading: WifiRelayStateReading = { state: WifiRelayState.On, queriedAt: at(40) };
    const test = (state: WifiRelayState, minutes: number): WifiRelayConnectionTest => ({
      state,
      responseTimeInMillis: state === WifiRelayState.Unreachable ? null : 38,
      testedAt: at(minutes),
    });

    it('should have no state before anything answered', () => {
      expect(currentWifiRelayState(null, null)).toBeNull();
    });

    it('should take the state of the query', () => {
      expect(currentWifiRelayState(reading, null)).toEqual({ state: WifiRelayState.On, askedAt: at(40) });
    });

    it('should take the state of a later test, also when the relay answered', () => {
      expect(currentWifiRelayState(reading, test(WifiRelayState.Off, 42))).toEqual({
        state: WifiRelayState.Off,
        askedAt: at(42),
      });
      expect(currentWifiRelayState(reading, test(WifiRelayState.Unreachable, 42))).toEqual({
        state: WifiRelayState.Unreachable,
        askedAt: at(42),
      });
    });

    it('should take the state of a later query over an earlier test', () => {
      expect(currentWifiRelayState({ ...reading, queriedAt: at(45) }, test(WifiRelayState.Unreachable, 42))).toEqual({
        state: WifiRelayState.On,
        askedAt: at(45),
      });
    });

    it('should take the state of a test while the query has no answer', () => {
      expect(currentWifiRelayState(null, test(WifiRelayState.Off, 42))).toEqual({
        state: WifiRelayState.Off,
        askedAt: at(42),
      });
    });
  });

  describe('canSwitchOffWifiRelay', () => {
    const askedAt = new Date(2026, 11, 26, 15, 40);

    it('should offer switching off only while the relay is shown on', () => {
      expect(canSwitchOffWifiRelay({ state: WifiRelayState.On, askedAt })).toBe(true);
      expect(canSwitchOffWifiRelay({ state: WifiRelayState.Off, askedAt })).toBe(false);
      expect(canSwitchOffWifiRelay({ state: WifiRelayState.Unreachable, askedAt })).toBe(false);
      expect(canSwitchOffWifiRelay(null)).toBe(false);
    });
  });

  describe('toFailedWifiRelayResult (WR-7, WR-8)', () => {
    it('should tell a relay that did not confirm the off command from any other failure', () => {
      expect(toFailedWifiRelayResult('WIFI_RELAY_NOT_SWITCHED_OFF')).toBe('notSwitchedOff');
      expect(toFailedWifiRelayResult('RESOURCE_NOT_FOUND')).toBe('failed');
      expect(toFailedWifiRelayResult(null)).toBe('failed');
    });
  });
});
