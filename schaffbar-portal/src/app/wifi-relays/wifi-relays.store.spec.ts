import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatSnackBar } from '@angular/material/snack-bar';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';

import { environment } from '../../environments/environment';
import { SHOW_ERROR_SNACKBAR } from '../shared/api/error-snackbar';
import { WifiRelayApiModel } from '../shared/api/wifi-relays/wifi-relay.api-model';
import { WifiRelayType } from '../shared/models/wifi-relay-type';
import { toWifiRelay } from './wifi-relay.mapper';
import { WifiRelaysStore } from './wifi-relays.store';

describe('WifiRelaysStore', () => {
  const url = `${environment.apiBaseUrl}/api/v1/wifi-relays`;
  const wifiRelays: WifiRelayApiModel[] = [
    {
      id: 'relay-1',
      type: WifiRelayType.Shelly1Gen3,
      ipAddress: '192.168.10.41',
      socketName: 'relay-fraese',
      createdAt: '2026-12-25T09:15:00Z',
    },
    {
      id: 'relay-3',
      type: WifiRelayType.Shelly1,
      ipAddress: '192.168.10.43',
      socketName: null,
      createdAt: '2026-12-25T09:16:00Z',
    },
  ];

  let store: InstanceType<typeof WifiRelaysStore>;
  let httpMock: HttpTestingController;
  let openSnackBar: Mock;
  let instant: MockInstance<TranslateService['instant']>;

  beforeEach(() => {
    openSnackBar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: MatSnackBar, useValue: { open: openSnackBar } },
      ],
    });
    store = TestBed.inject(WifiRelaysStore);
    httpMock = TestBed.inject(HttpTestingController);
    instant = vi.spyOn(TestBed.inject(TranslateService), 'instant');
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  // lets the resource react and send its request
  function trigger(): void {
    TestBed.tick();
  }

  // processes the flushed response
  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  // the key and the parameters the store chooses – showing and translating it is tested in mutation.spec.ts
  function expectSuccessMessage(key: string, params?: Record<string, unknown>): void {
    expect(instant).toHaveBeenCalledExactlyOnceWith(key, params);
    expect(openSnackBar).toHaveBeenCalledOnce();
  }

  const expectLoad = (): TestRequest => httpMock.expectOne((req) => req.method === 'GET' && req.url === url);

  async function load(): Promise<void> {
    trigger();
    expectLoad().flush(wifiRelays);
    await settle();
  }

  it('should load the relays on first use', async () => {
    await load();

    expect(store.wifiRelays()).toEqual(wifiRelays.map(toWifiRelay));
    expect(store.isLoading()).toBe(false);
    expect(store.hasLoadError()).toBe(false);
  });

  it('should show an empty list when there is no relay', async () => {
    trigger();
    expectLoad().flush([]);
    await settle();

    expect(store.wifiRelays()).toEqual([]);
  });

  it('should reload the relays on request', async () => {
    await load();

    store.reloadWifiRelays();
    trigger();
    expectLoad().flush([wifiRelays[0]]);
    await settle();

    expect(store.wifiRelays()).toEqual([toWifiRelay(wifiRelays[0])]);
  });

  it('should create a relay, reload the list and name it by its IP address', async () => {
    await load();

    store.createWifiRelay({ type: WifiRelayType.Shelly1, ipAddress: '192.168.10.42' });
    trigger();
    const create = httpMock.expectOne((req) => req.method === 'POST' && req.url === url);
    expect(create.request.body).toEqual({ type: WifiRelayType.Shelly1, ipAddress: '192.168.10.42', socketName: null });
    expect(store.createWifiRelay.isPending()).toBe(true);
    create.flush(null, { status: 201, statusText: 'Created' });
    trigger();

    expectLoad().flush(wifiRelays);
    await settle();
    expect(store.createWifiRelay.isPending()).toBe(false);
    expectSuccessMessage('wifiRelays.messages.createWifiRelay', { ipAddress: '192.168.10.42' });
  });

  it('should neither reload nor confirm when creating fails', async () => {
    await load();

    store.createWifiRelay({ type: WifiRelayType.Shelly1, ipAddress: '192.168.10.41', socketName: 'relay-07' });
    trigger();
    httpMock
      .expectOne((req) => req.method === 'POST' && req.url === url)
      .flush({ code: 'WIFI_RELAY_IP_ADDRESS_ALREADY_USED' }, { status: 409, statusText: 'Conflict' });
    await settle();

    httpMock.expectNone((req) => req.method === 'GET' && req.url === url);
    expect(openSnackBar).not.toHaveBeenCalled();
  });

  describe('delete', () => {
    const expectDelete = (): TestRequest =>
      httpMock.expectOne((req) => req.method === 'DELETE' && req.url === `${url}/relay-3`);

    it('should switch the relay off and delete it without a snackbar on error, reload the list and name it by its IP address', async () => {
      await load();

      store.deleteWifiRelay({ wifiRelayId: 'relay-3', force: false });
      trigger();
      const request = expectDelete();
      expect(request.request.params.has('force')).toBe(false);
      expect(request.request.context.get(SHOW_ERROR_SNACKBAR)).toBe(false);
      expect(store.deleteWifiRelay.isPending()).toBe(true);
      request.flush(null, { status: 204, statusText: 'No Content' });
      trigger();

      expectLoad().flush([wifiRelays[0]]);
      await settle();
      expect(store.deleteWifiRelay.isPending()).toBe(false);
      expect(store.deleteWifiRelayResult()).toBe('deleted');
      expect(store.wifiRelays()).toEqual([toWifiRelay(wifiRelays[0])]);
      expectSuccessMessage('wifiRelays.messages.deleteWifiRelay', { ipAddress: '192.168.10.43' });
    });

    it('should delete without switching off for „Trotzdem löschen“ and confirm it the same way', async () => {
      await load();

      store.deleteWifiRelay({ wifiRelayId: 'relay-3', force: true });
      trigger();
      const request = expectDelete();
      expect(request.request.params.get('force')).toBe('true');
      request.flush(null, { status: 204, statusText: 'No Content' });
      trigger();

      expectLoad().flush([wifiRelays[0]]);
      await settle();
      expect(store.deleteWifiRelayResult()).toBe('deleted');
      expectSuccessMessage('wifiRelays.messages.deleteWifiRelay', { ipAddress: '192.168.10.43' });
    });

    it('should record that the relay did not answer, and neither reload nor confirm (WR-8)', async () => {
      await load();

      store.deleteWifiRelay({ wifiRelayId: 'relay-3', force: false });
      trigger();
      expectDelete().flush(
        { status: 409, code: 'WIFI_RELAY_NOT_SWITCHED_OFF' },
        { status: 409, statusText: 'Conflict' },
      );
      await settle();

      httpMock.expectNone((req) => req.method === 'GET' && req.url === url);
      expect(store.deleteWifiRelayResult()).toBe('notSwitchedOff');
      expect(openSnackBar).not.toHaveBeenCalled();
    });

    it('should record any other error as failed and clear the result on request', async () => {
      await load();

      store.deleteWifiRelay({ wifiRelayId: 'relay-3', force: true });
      trigger();
      expectDelete().flush('boom', { status: 500, statusText: 'Server Error' });
      await settle();
      expect(store.deleteWifiRelayResult()).toBe('failed');
      expect(openSnackBar).not.toHaveBeenCalled();

      store.clearDeleteWifiRelayResult();

      expect(store.deleteWifiRelayResult()).toBeNull();
    });
  });

  it('should expose a load error for a response that does not match the schema', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    trigger();
    expectLoad().flush([{ id: 'relay-1' }]);
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.wifiRelays()).toEqual([]);
  });
});
