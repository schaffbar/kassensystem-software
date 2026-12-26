import { computed, inject } from '@angular/core';

import { patchState, signalStore, withComputed, withMethods, withProps, withState } from '@ngrx/signals';

import { problemCodeOf } from '../shared/api/problem-code';
import { WifiRelaysApiService } from '../shared/api/wifi-relays/wifi-relays.api-service';
import { mutation } from '../shared/state/mutation';
import { toCreateWifiRelayRequest, toWifiRelay } from './wifi-relay.mapper';
import {
  CreateWifiRelayCommand,
  DeleteWifiRelayCommand,
  DeleteWifiRelayResult,
  toFailedWifiRelayResult,
  WifiRelay,
} from './wifi-relay.model';

interface WifiRelaysState {
  // followed by the open delete dialog; cleared by the caller before it opens the dialog
  deleteWifiRelayResult: DeleteWifiRelayResult | null;
}

export const WifiRelaysStore = signalStore(
  { providedIn: 'root' },
  withState<WifiRelaysState>({ deleteWifiRelayResult: null }),
  withProps(() => {
    const wifiRelaysApi = inject(WifiRelaysApiService);
    return {
      _wifiRelaysApi: wifiRelaysApi,
      // loads on first use of the store; the detail page reads it too, for the IP address check of WR-3
      _wifiRelaysResource: wifiRelaysApi.wifiRelaysResource(),
    };
  }),
  withComputed(({ _wifiRelaysResource }) => ({
    // hasValue() stays true while reloading, so the list keeps showing the entries instead of flickering
    wifiRelays: computed(() => (_wifiRelaysResource.hasValue() ? _wifiRelaysResource.value().map(toWifiRelay) : [])),
    isLoading: computed(() => _wifiRelaysResource.isLoading()),
    hasLoadError: computed(() => !!_wifiRelaysResource.error()),
  })),
  withMethods((store) => ({
    reloadWifiRelays(): void {
      store._wifiRelaysResource.reload();
    },
    clearDeleteWifiRelayResult(): void {
      patchState(store, { deleteWifiRelayResult: null });
    },
    createWifiRelay: mutation<CreateWifiRelayCommand>({
      request: (command) => store._wifiRelaysApi.createWifiRelay(toCreateWifiRelayRequest(command)),
      onSuccess: () => store._wifiRelaysResource.reload(),
      // a relay is known by its IP address
      successMessage: (command) => ({
        key: 'wifiRelays.messages.createWifiRelay',
        params: { ipAddress: command.ipAddress },
      }),
    }),
    // the dialog stays open and shows the result; its request has no snackbar of the error interceptor
    deleteWifiRelay: mutation<DeleteWifiRelayCommand>({
      request: (command) => store._wifiRelaysApi.deleteWifiRelay(command.wifiRelayId, command.force),
      onSuccess: () => {
        patchState(store, { deleteWifiRelayResult: 'deleted' });
        store._wifiRelaysResource.reload();
      },
      onError: (error) => patchState(store, { deleteWifiRelayResult: toFailedWifiRelayResult(problemCodeOf(error)) }),
      successMessage: (command) => ({
        key: 'wifiRelays.messages.deleteWifiRelay',
        params: { ipAddress: findIpAddress(store.wifiRelays(), command.wifiRelayId) },
      }),
    }),
  })),
);

// ----------------------------------------------------------------------------
// helper

// the row that is deleted – a delete is only started from a row of the list
function findIpAddress(wifiRelays: WifiRelay[], wifiRelayId: string): string {
  return wifiRelays.find((wifiRelay) => wifiRelay.id === wifiRelayId)?.ipAddress ?? '';
}
