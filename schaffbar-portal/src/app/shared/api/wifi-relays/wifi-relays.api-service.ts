import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import { Observable } from 'rxjs';
import * as z from 'zod';

import { API_URL } from '../api-url';
import { withoutErrorSnackbar } from '../error-snackbar';
import { parseWith } from '../parse';
import {
  CreateWifiRelayRequest,
  UpdateWifiRelayRequest,
  WifiRelayApiModel,
  WifiRelayConnectionTestApiModel,
  wifiRelayConnectionTestSchema,
  wifiRelaySchema,
  WifiRelayStateApiModel,
  wifiRelayStateSchema,
} from './wifi-relay.api-model';

const WIFI_RELAYS_API_URL = `${API_URL}/wifi-relays`;

@Service()
export class WifiRelaysApiService {
  private readonly http = inject(HttpClient);

  // --------------------------------------------------------------------------
  // queries

  wifiRelaysResource(): HttpResourceRef<WifiRelayApiModel[] | undefined> {
    return httpResource(() => WIFI_RELAYS_API_URL, {
      parse: parseWith(z.array(wifiRelaySchema), 'GET /wifi-relays'),
    });
  }

  wifiRelayResource(id: () => string | null): HttpResourceRef<WifiRelayApiModel | undefined> {
    return httpResource(
      () => {
        const wifiRelayId = id();
        return wifiRelayId ? `${WIFI_RELAYS_API_URL}/${wifiRelayId}` : undefined;
      },
      { parse: parseWith(wifiRelaySchema, 'GET /wifi-relays/{wifiRelayId}') },
    );
  }

  wifiRelayStateResource(id: () => string | null): HttpResourceRef<WifiRelayStateApiModel | undefined> {
    return httpResource(
      () => {
        const wifiRelayId = id();
        return wifiRelayId ? `${WIFI_RELAYS_API_URL}/${wifiRelayId}/state` : undefined;
      },
      { parse: parseWith(wifiRelayStateSchema, 'GET /wifi-relays/{wifiRelayId}/state') },
    );
  }

  wifiRelayConnectionTestResource(
    id: () => string | null,
  ): HttpResourceRef<WifiRelayConnectionTestApiModel | undefined> {
    return httpResource(
      () => {
        const wifiRelayId = id();
        return wifiRelayId ? `${WIFI_RELAYS_API_URL}/${wifiRelayId}/connection-test` : undefined;
      },
      { parse: parseWith(wifiRelayConnectionTestSchema, 'GET /wifi-relays/{wifiRelayId}/connection-test') },
    );
  }

  // --------------------------------------------------------------------------
  // commands

  createWifiRelay(request: CreateWifiRelayRequest): Observable<void> {
    return this.http.post<void>(WIFI_RELAYS_API_URL, request);
  }

  updateWifiRelay(wifiRelayId: string, request: UpdateWifiRelayRequest): Observable<void> {
    return this.http.put<void>(`${WIFI_RELAYS_API_URL}/${wifiRelayId}`, request);
  }

  switchOffWifiRelay(wifiRelayId: string): Observable<void> {
    return this.http.put<void>(`${WIFI_RELAYS_API_URL}/${wifiRelayId}/switch-off`, {}, withoutErrorSnackbar());
  }

  deleteWifiRelay(wifiRelayId: string, force: boolean): Observable<void> {
    const options = withoutErrorSnackbar();
    return this.http.delete<void>(
      `${WIFI_RELAYS_API_URL}/${wifiRelayId}`,
      force ? { ...options, params: { force: true } } : options,
    );
  }
}
