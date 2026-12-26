import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { MatSnackBar } from '@angular/material/snack-bar';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';

import { environment } from '../../../../environments/environment';
import { SHOW_ERROR_SNACKBAR } from '../../../shared/api/error-snackbar';
import {
  WifiRelayApiModel,
  WifiRelayConnectionTestApiModel,
  WifiRelayStateApiModel,
} from '../../../shared/api/wifi-relays/wifi-relay.api-model';
import { WifiRelayState } from '../../../shared/models/wifi-relay-state';
import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { toWifiRelay, toWifiRelayConnectionTest } from '../../wifi-relay.mapper';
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
  const relayState: WifiRelayStateApiModel = { state: WifiRelayState.On, queriedAt: '2026-12-26T14:40:00Z' };
  const online: WifiRelayConnectionTestApiModel = {
    state: WifiRelayState.Off,
    responseTimeInMillis: 38,
    testedAt: '2026-12-26T14:42:00Z',
  };
  const offline: WifiRelayConnectionTestApiModel = {
    state: WifiRelayState.Unreachable,
    responseTimeInMillis: null,
    testedAt: '2026-12-26T14:43:00Z',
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
        provideRouter([]),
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

  const expectGet = (path: string) => httpMock.expectOne((req) => req.method === 'GET' && req.url === `${url}${path}`);
  const expectRelay = () => expectGet('/relay-1');
  const expectState = () => expectGet('/relay-1/state');
  const expectConnectionTest = () => expectGet('/relay-1/connection-test');

  async function loadRelay(): Promise<void> {
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(wifiRelay);
    expectState().flush(relayState);
    await settle();
  }

  async function testConnection(answer: WifiRelayConnectionTestApiModel): Promise<void> {
    store.testWifiRelayConnection();
    trigger();
    expectConnectionTest().flush(answer);
    await settle();
  }

  it('should not load anything without an id', () => {
    trigger();

    httpMock.expectNone(() => true);
    expect(store.wifiRelay()).toBeNull();
    expect(store.currentWifiRelayState()).toBeNull();
  });

  it('should load the relay and ask its state when the id is set', async () => {
    await loadRelay();

    expect(store.wifiRelay()).toEqual(toWifiRelay(wifiRelay));
    expect(store.isLoading()).toBe(false);
    expect(store.hasLoadError()).toBe(false);
    expect(store.isNotFound()).toBe(false);
    expect(store.currentWifiRelayState()).toEqual({
      state: WifiRelayState.On,
      askedAt: new Date('2026-12-26T14:40:00Z'),
    });
    expect(store.isQueryingWifiRelayState()).toBe(false);
    expect(store.hasWifiRelayStateLoadError()).toBe(false);
  });

  it('should show the relay without waiting for its state', async () => {
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(wifiRelay);
    const state = expectState();
    // settle() would wait for the open state request
    await new Promise((resolve) => setTimeout(resolve));

    expect(store.wifiRelay()).toEqual(toWifiRelay(wifiRelay));
    expect(store.isLoading()).toBe(false);
    expect(store.isQueryingWifiRelayState()).toBe(true);
    expect(store.currentWifiRelayState()).toBeNull();

    state.flush(relayState);
    await settle();
  });

  it('should reload the relay and ask its state again, but not test the connection', async () => {
    await loadRelay();

    store.reloadWifiRelay();
    trigger();
    expectRelay().flush({ ...wifiRelay, socketName: 'relay-07' });
    expectState().flush({ state: WifiRelayState.Off, queriedAt: '2026-12-26T14:45:00Z' });
    await settle();

    httpMock.expectNone(`${url}/relay-1/connection-test`);
    expect(store.wifiRelay()?.socketName).toBe('relay-07');
    expect(store.currentWifiRelayState()?.state).toBe(WifiRelayState.Off);
  });

  it('should ask the state again and keep the last state while asking', async () => {
    await loadRelay();

    store.reloadWifiRelayState();
    trigger();
    const state = expectState();
    httpMock.expectNone(`${url}/relay-1`);
    expect(store.isQueryingWifiRelayState()).toBe(true);
    expect(store.currentWifiRelayState()?.state).toBe(WifiRelayState.On);

    state.flush({ state: WifiRelayState.Unreachable, queriedAt: '2026-12-26T14:45:00Z' });
    await settle();
    expect(store.isQueryingWifiRelayState()).toBe(false);
    expect(store.currentWifiRelayState()).toEqual({
      state: WifiRelayState.Unreachable,
      askedAt: new Date('2026-12-26T14:45:00Z'),
    });
  });

  it('should keep a failed state query out of the load state of the page', async () => {
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(wifiRelay);
    expectState().flush(null, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(store.hasWifiRelayStateLoadError()).toBe(true);
    expect(store.currentWifiRelayState()).toBeNull();
    expect(store.hasLoadError()).toBe(false);
    expect(store.wifiRelay()).toEqual(toWifiRelay(wifiRelay));
  });

  it('should expose a state load error for a state answer that does not match the schema', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(wifiRelay);
    expectState().flush({ ...relayState, state: 'BROKEN' });
    await settle();

    expect(store.hasWifiRelayStateLoadError()).toBe(true);
    expect(store.hasLoadError()).toBe(false);
  });

  describe('connection test', () => {
    it('should test the connection only on request', async () => {
      await loadRelay();

      httpMock.expectNone(`${url}/relay-1/connection-test`);
      expect(store.wifiRelayConnectionTest()).toBeNull();
      expect(store.isTestingWifiRelayConnection()).toBe(false);
    });

    it('should test the connection and take its state for the current state', async () => {
      await loadRelay();

      store.testWifiRelayConnection();
      trigger();
      const test = expectConnectionTest();
      expect(store.isTestingWifiRelayConnection()).toBe(true);
      test.flush(online);
      await settle();

      expect(store.isTestingWifiRelayConnection()).toBe(false);
      expect(store.wifiRelayConnectionTest()).toEqual(toWifiRelayConnectionTest(online));
      expect(store.currentWifiRelayState()).toEqual({
        state: WifiRelayState.Off,
        askedAt: new Date('2026-12-26T14:42:00Z'),
      });
    });

    it('should keep the missing response time of a relay that does not answer', async () => {
      await loadRelay();

      await testConnection(offline);

      expect(store.wifiRelayConnectionTest()).toEqual({
        state: WifiRelayState.Unreachable,
        responseTimeInMillis: null,
        testedAt: new Date('2026-12-26T14:43:00Z'),
      });
      expect(store.currentWifiRelayState()?.state).toBe(WifiRelayState.Unreachable);
    });

    it('should test again on every further request', async () => {
      await loadRelay();
      await testConnection(offline);

      await testConnection(online);

      expect(store.wifiRelayConnectionTest()).toEqual(toWifiRelayConnectionTest(online));
    });

    it('should not start a second test while one runs', async () => {
      await loadRelay();
      store.testWifiRelayConnection();
      trigger();
      const test = expectConnectionTest();

      store.testWifiRelayConnection();
      trigger();

      httpMock.expectNone(`${url}/relay-1/connection-test`);
      test.flush(online);
      await settle();
    });

    it('should keep the result when the state is asked again, and show the later state', async () => {
      await loadRelay();
      await testConnection(offline);

      store.reloadWifiRelayState();
      trigger();
      expectState().flush({ state: WifiRelayState.On, queriedAt: '2026-12-26T14:45:00Z' });
      await settle();

      expect(store.wifiRelayConnectionTest()).toEqual(toWifiRelayConnectionTest(offline));
      expect(store.currentWifiRelayState()?.state).toBe(WifiRelayState.On);
    });

    it('should show no result when the test request fails', async () => {
      await loadRelay();

      store.testWifiRelayConnection();
      trigger();
      expectConnectionTest().flush(null, { status: 500, statusText: 'Server Error' });
      await settle();

      expect(store.wifiRelayConnectionTest()).toBeNull();
      expect(store.currentWifiRelayState()?.state).toBe(WifiRelayState.On);
      expect(store.hasLoadError()).toBe(false);
    });
  });

  it('should update the relay, reload it, ask its state anew without the old one, remove the test result and name it by its new IP address', async () => {
    await loadRelay();
    await testConnection(online);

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
    const state = expectState();
    // settle() would wait for the open state request
    await new Promise((resolve) => setTimeout(resolve));
    // the state of the old address is gone – the card asks as on opening
    expect(store.currentWifiRelayState()).toBeNull();
    expect(store.isQueryingWifiRelayState()).toBe(true);
    expect(store.wifiRelayConnectionTest()).toBeNull();

    state.flush({ state: WifiRelayState.Unreachable, queriedAt: '2026-12-26T14:50:00Z' });
    await settle();
    httpMock.expectNone(`${url}/relay-1/connection-test`);
    expect(store.updateWifiRelay.isPending()).toBe(false);
    expect(store.wifiRelay()?.ipAddress).toBe('192.168.10.44');
    expect(store.wifiRelayConnectionTest()).toBeNull();
    expect(store.currentWifiRelayState()?.state).toBe(WifiRelayState.Unreachable);
    expectSuccessMessage('wifiRelays.messages.updateWifiRelay', { ipAddress: '192.168.10.44' });
  });

  it('should test anew after an update removed the result', async () => {
    await loadRelay();
    await testConnection(online);
    store.updateWifiRelay({ wifiRelayId: 'relay-1', type: WifiRelayType.Shelly1Gen3, ipAddress: '192.168.10.44' });
    trigger();
    httpMock
      .expectOne((req) => req.method === 'PUT' && req.url === `${url}/relay-1`)
      .flush(null, { status: 204, statusText: 'No Content' });
    trigger();
    expectRelay().flush({ ...wifiRelay, ipAddress: '192.168.10.44' });
    expectState().flush(relayState);
    await settle();

    await testConnection(offline);

    expect(store.wifiRelayConnectionTest()).toEqual(toWifiRelayConnectionTest(offline));
  });

  it('should ask the state anew after an update also when the last query failed', async () => {
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(wifiRelay);
    expectState().flush(null, { status: 500, statusText: 'Server Error' });
    await settle();

    store.updateWifiRelay({ wifiRelayId: 'relay-1', type: WifiRelayType.Shelly1Gen3, ipAddress: '192.168.10.44' });
    trigger();
    httpMock
      .expectOne((req) => req.method === 'PUT' && req.url === `${url}/relay-1`)
      .flush(null, { status: 204, statusText: 'No Content' });
    trigger();
    expectRelay().flush({ ...wifiRelay, ipAddress: '192.168.10.44' });
    expectState().flush(relayState);
    await settle();

    expect(store.hasWifiRelayStateLoadError()).toBe(false);
    expect(store.currentWifiRelayState()?.state).toBe(WifiRelayState.On);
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

  describe('switching off', () => {
    const expectSwitchOff = () =>
      httpMock.expectOne((req) => req.method === 'PUT' && req.url === `${url}/relay-1/switch-off`);

    it('should offer switching off only while the relay is shown on', async () => {
      await loadRelay();
      expect(store.canSwitchOffWifiRelay()).toBe(true);

      await testConnection(online);

      expect(store.canSwitchOffWifiRelay()).toBe(false);
    });

    it('should switch the relay off without a snackbar on error, ask its state again and confirm it', async () => {
      await loadRelay();

      store.switchOffWifiRelay({ wifiRelayId: 'relay-1' });
      trigger();
      const switchOff = expectSwitchOff();
      expect(switchOff.request.body).toEqual({});
      expect(switchOff.request.context.get(SHOW_ERROR_SNACKBAR)).toBe(false);
      expect(store.switchOffWifiRelay.isPending()).toBe(true);
      switchOff.flush(null, { status: 204, statusText: 'No Content' });
      trigger();

      expectState().flush({ state: WifiRelayState.Off, queriedAt: '2026-12-26T14:46:00Z' });
      await settle();
      httpMock.expectNone(`${url}/relay-1`);
      expect(store.switchOffWifiRelay.isPending()).toBe(false);
      expect(store.switchOffWifiRelayResult()).toBe('switchedOff');
      expect(store.currentWifiRelayState()).toEqual({
        state: WifiRelayState.Off,
        askedAt: new Date('2026-12-26T14:46:00Z'),
      });
      expectSuccessMessage('wifiRelays.messages.switchOffWifiRelay', { ipAddress: '192.168.10.41' });
    });

    it('should record that the relay did not answer, and neither ask again nor confirm (WR-7)', async () => {
      await loadRelay();

      store.switchOffWifiRelay({ wifiRelayId: 'relay-1' });
      trigger();
      expectSwitchOff().flush(
        { status: 409, code: 'WIFI_RELAY_NOT_SWITCHED_OFF' },
        { status: 409, statusText: 'Conflict' },
      );
      await settle();

      httpMock.expectNone(`${url}/relay-1/state`);
      expect(store.switchOffWifiRelayResult()).toBe('notSwitchedOff');
      expect(store.currentWifiRelayState()?.state).toBe(WifiRelayState.On);
      expect(openSnackBar).not.toHaveBeenCalled();
    });

    it('should record any other error as failed and clear the result on request', async () => {
      await loadRelay();

      store.switchOffWifiRelay({ wifiRelayId: 'relay-1' });
      trigger();
      expectSwitchOff().flush(null, { status: 500, statusText: 'Server Error' });
      await settle();
      expect(store.switchOffWifiRelayResult()).toBe('failed');

      store.clearSwitchOffWifiRelayResult();

      expect(store.switchOffWifiRelayResult()).toBeNull();
    });
  });

  describe('delete', () => {
    const expectDelete = () => httpMock.expectOne((req) => req.method === 'DELETE' && req.url === `${url}/relay-1`);

    it('should switch the relay off and delete it without a snackbar on error, go to the list and name it by its IP address', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await loadRelay();

      store.deleteWifiRelay({ wifiRelayId: 'relay-1', force: false });
      trigger();
      const request = expectDelete();
      expect(request.request.params.has('force')).toBe(false);
      expect(request.request.context.get(SHOW_ERROR_SNACKBAR)).toBe(false);
      request.flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      expect(store.deleteWifiRelayResult()).toBe('deleted');
      expect(navigate).toHaveBeenCalledExactlyOnceWith(['wifi-relays']);
      expectSuccessMessage('wifiRelays.messages.deleteWifiRelay', { ipAddress: '192.168.10.41' });
    });

    it('should delete without switching off for „Trotzdem löschen“', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await loadRelay();

      store.deleteWifiRelay({ wifiRelayId: 'relay-1', force: true });
      trigger();
      const request = expectDelete();
      expect(request.request.params.get('force')).toBe('true');
      request.flush(null, { status: 204, statusText: 'No Content' });
      await settle();

      expect(navigate).toHaveBeenCalledExactlyOnceWith(['wifi-relays']);
      expectSuccessMessage('wifiRelays.messages.deleteWifiRelay', { ipAddress: '192.168.10.41' });
    });

    it.each([
      ['notSwitchedOff', { status: 409, code: 'WIFI_RELAY_NOT_SWITCHED_OFF' }, 409],
      ['failed', null, 500],
    ] as const)('should record %s, stay on the page and not confirm', async (result, body, status) => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await loadRelay();

      store.deleteWifiRelay({ wifiRelayId: 'relay-1', force: false });
      trigger();
      expectDelete().flush(body, { status, statusText: 'Error' });
      await settle();

      expect(store.deleteWifiRelayResult()).toBe(result);
      expect(navigate).not.toHaveBeenCalled();
      expect(openSnackBar).not.toHaveBeenCalled();

      store.clearDeleteWifiRelayResult();
      expect(store.deleteWifiRelayResult()).toBeNull();
    });
  });

  it('should tell an unknown relay apart from a load error', async () => {
    const notFound = { status: 404, statusText: 'Not Found' };
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush({ code: 'RESOURCE_NOT_FOUND', resource: 'WIFI_RELAY' }, notFound);
    expectState().flush({ code: 'RESOURCE_NOT_FOUND', resource: 'WIFI_RELAY' }, notFound);
    await settle();

    expect(store.isNotFound()).toBe(true);
    expect(store.hasLoadError()).toBe(false);
    expect(store.wifiRelay()).toBeNull();
  });

  it('should expose a load error when the server fails', async () => {
    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush(null, { status: 500, statusText: 'Server Error' });
    expectState().flush(relayState);
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.isNotFound()).toBe(false);
  });

  it('should expose a load error for a response that does not match the schema', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    store.setWifiRelayId('relay-1');
    trigger();
    expectRelay().flush({ ...wifiRelay, type: 'SHELLY_PLUS' });
    expectState().flush(relayState);
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.isNotFound()).toBe(false);
    expect(store.wifiRelay()).toBeNull();
  });
});
