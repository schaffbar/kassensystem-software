import { describe, expect, it } from 'vitest';

import { WifiRelayState } from '../shared/models/wifi-relay-state';
import { WifiRelayType } from '../shared/models/wifi-relay-type';
import {
  toCreateWifiRelayRequest,
  toUpdateWifiRelayRequest,
  toWifiRelay,
  toWifiRelayConnectionTest,
  toWifiRelayStateReading,
} from './wifi-relay.mapper';

describe('wifi-relay.mapper', () => {
  describe('toWifiRelay', () => {
    it('should map the API model and parse the creation date', () => {
      expect(
        toWifiRelay({
          id: 'relay-1',
          type: WifiRelayType.Shelly1Gen3,
          ipAddress: '192.168.10.41',
          socketName: 'relay-fraese',
          createdAt: '2026-12-25T09:15:00Z',
        }),
      ).toEqual({
        id: 'relay-1',
        type: WifiRelayType.Shelly1Gen3,
        ipAddress: '192.168.10.41',
        socketName: 'relay-fraese',
        createdAt: new Date('2026-12-25T09:15:00Z'),
      });
    });

    it('should keep a missing socket name as null', () => {
      expect(
        toWifiRelay({
          id: 'relay-3',
          type: WifiRelayType.Shelly1,
          ipAddress: '192.168.10.43',
          socketName: null,
          createdAt: '2026-12-25T09:15:00Z',
        }).socketName,
      ).toBeNull();
    });
  });

  describe('toWifiRelayStateReading', () => {
    it('should map the state and parse the time of the query', () => {
      expect(toWifiRelayStateReading({ state: WifiRelayState.On, queriedAt: '2026-12-26T14:40:12.345Z' })).toEqual({
        state: WifiRelayState.On,
        queriedAt: new Date('2026-12-26T14:40:12.345Z'),
      });
    });
  });

  describe('toWifiRelayConnectionTest', () => {
    it('should map the state, the response time and parse the time of the test', () => {
      expect(
        toWifiRelayConnectionTest({
          state: WifiRelayState.Off,
          responseTimeInMillis: 38,
          testedAt: '2026-12-26T14:42:00Z',
        }),
      ).toEqual({ state: WifiRelayState.Off, responseTimeInMillis: 38, testedAt: new Date('2026-12-26T14:42:00Z') });
    });

    it('should keep the missing response time of a relay that does not answer as null', () => {
      expect(
        toWifiRelayConnectionTest({
          state: WifiRelayState.Unreachable,
          responseTimeInMillis: null,
          testedAt: '2026-12-26T14:42:00Z',
        }).responseTimeInMillis,
      ).toBeNull();
    });
  });

  describe('toCreateWifiRelayRequest', () => {
    it('should send type, IP address and socket name', () => {
      expect(
        toCreateWifiRelayRequest({
          type: WifiRelayType.Shelly1,
          ipAddress: '192.168.10.42',
          socketName: 'relay-laser',
        }),
      ).toEqual({ type: WifiRelayType.Shelly1, ipAddress: '192.168.10.42', socketName: 'relay-laser' });
    });

    it('should send null for a missing socket name', () => {
      expect(toCreateWifiRelayRequest({ type: WifiRelayType.Shelly1, ipAddress: '192.168.10.42' })).toEqual({
        type: WifiRelayType.Shelly1,
        ipAddress: '192.168.10.42',
        socketName: null,
      });
    });
  });

  describe('toUpdateWifiRelayRequest', () => {
    it('should send the fields without the id', () => {
      expect(
        toUpdateWifiRelayRequest({
          wifiRelayId: 'relay-1',
          type: WifiRelayType.Shelly1,
          ipAddress: '192.168.10.44',
        }),
      ).toEqual({ type: WifiRelayType.Shelly1, ipAddress: '192.168.10.44', socketName: null });
    });
  });
});
