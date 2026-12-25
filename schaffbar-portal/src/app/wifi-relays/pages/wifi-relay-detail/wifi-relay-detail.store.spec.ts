import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatSnackBar } from '@angular/material/snack-bar';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';

import { environment } from '../../../../environments/environment';
import { WifiRelayApiModel } from '../../../shared/api/wifi-relays/wifi-relay.api-model';
import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { toWifiRelay } from '../../wifi-relay.mapper';
import { WifiRelayDetailStore } from './wifi-relay-detail.store';

describe('WifiRelayDetailStore', () => {
  const url = `${environment.apiBaseUrl}/api/v1/wifi-relays`;
  const wifiRelay: WifiRelayApiModel = {
    id: 'relay-1',
    type: WifiRelayType.Shelly1Gen3,
    ipAddress: '192.168.10.41',
    socketName: 'relay-fraese',
    createdAt: '2026-12-25T09:15:00Z',
  };

  let store: InstanceType<typeof WifiRelayDetailStore>;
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
        WifiRelayDetailStore,
      ],
    });
    store = TestBed.inject(WifiRelayDetailStore);
    httpMock = TestBed.inject(HttpTestingController);
    instant = vi.spyOn(TestBed.inject(TranslateService), 'instant');
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  // lets the resource react to signal changes and send its request (whenStable() would wait for the open request)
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

  const expectRelay = () => httpMock.expectOne((req) => req.method === 'GET' && req.url === `${url}/relay-1`);

  async function loadRelay(): Promise<void> {
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(wifiRelay);
    await settle();
  }

  it('should not load anything without an id', () => {
    trigger();

    httpMock.expectNone(() => true);
    expect(store.wifiRelay()).toBeNull();
  });

  it('should load the relay when the id is set', async () => {
    await loadRelay();

    expect(store.wifiRelay()).toEqual(toWifiRelay(wifiRelay));
    expect(store.isLoading()).toBe(false);
    expect(store.hasLoadError()).toBe(false);
    expect(store.isNotFound()).toBe(false);
  });

  it('should reload the relay on request', async () => {
    await loadRelay();

    store.reloadWifiRelay();
    trigger();
    expectRelay().flush({ ...wifiRelay, socketName: 'relay-07' });
    await settle();

    expect(store.wifiRelay()?.socketName).toBe('relay-07');
  });

  it('should update the relay, reload it and name it by its new IP address', async () => {
    await loadRelay();

    store.updateWifiRelay({
      wifiRelayId: 'relay-1',
      type: WifiRelayType.Shelly1,
      ipAddress: '192.168.10.44',
      socketName: 'relay-07',
    });
    trigger();
    const update = httpMock.expectOne((req) => req.method === 'PUT' && req.url === `${url}/relay-1`);
    expect(update.request.body).toEqual({
      type: WifiRelayType.Shelly1,
      ipAddress: '192.168.10.44',
      socketName: 'relay-07',
    });
    expect(store.updateWifiRelay.isPending()).toBe(true);
    update.flush(null, { status: 204, statusText: 'No Content' });
    trigger();

    expectRelay().flush({ ...wifiRelay, type: WifiRelayType.Shelly1, ipAddress: '192.168.10.44' });
    await settle();
    expect(store.updateWifiRelay.isPending()).toBe(false);
    expect(store.wifiRelay()?.ipAddress).toBe('192.168.10.44');
    expectSuccessMessage('wifiRelays.messages.updateWifiRelay', { ipAddress: '192.168.10.44' });
  });

  it('should neither reload nor confirm when updating fails', async () => {
    await loadRelay();

    store.updateWifiRelay({ wifiRelayId: 'relay-1', type: WifiRelayType.Shelly1Gen3, ipAddress: '192.168.10.42' });
    trigger();
    httpMock
      .expectOne((req) => req.method === 'PUT' && req.url === `${url}/relay-1`)
      .flush({ code: 'WIFI_RELAY_IP_ADDRESS_ALREADY_USED' }, { status: 409, statusText: 'Conflict' });
    await settle();

    expect(openSnackBar).not.toHaveBeenCalled();
    expect(store.wifiRelay()).toEqual(toWifiRelay(wifiRelay));
  });

  it('should tell an unknown relay apart from a load error', async () => {
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(
      { code: 'RESOURCE_NOT_FOUND', resource: 'WIFI_RELAY' },
      { status: 404, statusText: 'Not Found' },
    );
    await settle();

    expect(store.isNotFound()).toBe(true);
    expect(store.hasLoadError()).toBe(false);
    expect(store.wifiRelay()).toBeNull();
  });

  it('should expose a load error when the server fails', async () => {
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(null, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.isNotFound()).toBe(false);
  });

  it('should expose a load error for a response that does not match the schema', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush({ ...wifiRelay, type: 'SHELLY_PLUS' });
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.isNotFound()).toBe(false);
    expect(store.wifiRelay()).toBeNull();
  });
});
