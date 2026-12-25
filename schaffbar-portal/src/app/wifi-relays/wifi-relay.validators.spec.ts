import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, ValidationError } from '@angular/forms/signals';

import { beforeEach, describe, expect, it } from 'vitest';

import { WifiRelay } from './wifi-relay.model';
import { validateIpAddress, validateUniqueWifiRelayIpAddress } from './wifi-relay.validators';

describe('wifi-relay.validators', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  describe('validateIpAddress', () => {
    function ipAddressErrors(ipAddress: string): ValidationError[] {
      const ipAddressForm = TestBed.runInInjectionContext(() =>
        form(signal({ ipAddress }), (schema) => validateIpAddress(schema.ipAddress)),
      );
      return ipAddressForm.ipAddress().errors();
    }

    it('should reject an address the backend rejects with the text of the dialog', () => {
      expect(ipAddressErrors('192.168.10.042')).toEqual([
        expect.objectContaining({
          kind: 'ipAddress',
          message: 'wifiRelays.dialogs.wifiRelayForm.errors.invalidIpAddress',
        }),
      ]);
    });

    it('should accept an address and leave an empty field to "required"', () => {
      expect(ipAddressErrors('192.168.10.42')).toEqual([]);
      expect(ipAddressErrors('')).toEqual([]);
    });
  });

  describe('validateUniqueWifiRelayIpAddress', () => {
    const wifiRelays = signal<Pick<WifiRelay, 'id' | 'ipAddress'>[]>([]);

    beforeEach(() => {
      wifiRelays.set([
        { id: 'relay-1', ipAddress: '192.168.10.41' },
        { id: 'relay-2', ipAddress: '192.168.10.42' },
      ]);
    });

    function ipAddressErrors(ipAddress: string, wifiRelayId: string | null): () => ValidationError[] {
      const ipAddressForm = TestBed.runInInjectionContext(() =>
        form(signal({ ipAddress }), (schema) =>
          validateUniqueWifiRelayIpAddress(schema.ipAddress, wifiRelayId, wifiRelays),
        ),
      );
      return () => ipAddressForm.ipAddress().errors();
    }

    it('should reject the address of another relay with the text of the backend error', () => {
      expect(ipAddressErrors('192.168.10.42', 'relay-1')()).toEqual([
        expect.objectContaining({
          kind: 'ipAddressUsed',
          message: 'shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED',
        }),
      ]);
    });

    it('should accept its own and a free address', () => {
      expect(ipAddressErrors('192.168.10.42', 'relay-2')()).toEqual([]);
      expect(ipAddressErrors('192.168.10.43', null)()).toEqual([]);
    });

    it('should follow the list of relays', () => {
      const errors = ipAddressErrors('192.168.10.43', null);
      expect(errors()).toEqual([]);

      wifiRelays.set([...wifiRelays(), { id: 'relay-3', ipAddress: '192.168.10.43' }]);

      expect(errors()).toEqual([expect.objectContaining({ kind: 'ipAddressUsed' })]);
    });
  });
});
