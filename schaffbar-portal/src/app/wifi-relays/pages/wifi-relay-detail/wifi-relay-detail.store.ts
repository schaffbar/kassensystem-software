import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { computed, inject } from '@angular/core';

import { patchState, signalMethod, signalStore, withComputed, withMethods, withProps, withState } from '@ngrx/signals';

import { WifiRelaysApiService } from '../../../shared/api/wifi-relays/wifi-relays.api-service';
import { mutation } from '../../../shared/state/mutation';
import { toUpdateWifiRelayRequest, toWifiRelay } from '../../wifi-relay.mapper';
import { UpdateWifiRelayCommand } from '../../wifi-relay.model';

interface WifiRelayDetailState {
  wifiRelayId: string | null;
}

export const WifiRelayDetailStore = signalStore(
  withState<WifiRelayDetailState>({ wifiRelayId: null }),
  withProps((store) => {
    const wifiRelaysApi = inject(WifiRelaysApiService);
    return {
      _wifiRelaysApi: wifiRelaysApi,
      // (re)loads whenever the id changes
      _wifiRelayResource: wifiRelaysApi.wifiRelayResource(store.wifiRelayId),
    };
  }),
  withComputed(({ _wifiRelayResource }) => {
    // an unknown id (deleted, an old link) is no load error: the page says it is not there and leads back to the list
    const isNotFound = computed(() => {
      const error = _wifiRelayResource.error();
      return error instanceof HttpErrorResponse && error.status === HttpStatusCode.NotFound;
    });
    return {
      // hasValue() stays true while reloading, so the page keeps showing the relay instead of flickering
      wifiRelay: computed(() => (_wifiRelayResource.hasValue() ? toWifiRelay(_wifiRelayResource.value()) : null)),
      isLoading: computed(() => _wifiRelayResource.isLoading()),
      isNotFound,
      hasLoadError: computed(() => !!_wifiRelayResource.error() && !isNotFound()),
    };
  }),
  withMethods((store) => ({
    setWifiRelayId: signalMethod<string>((wifiRelayId) => {
      patchState(store, { wifiRelayId });
    }),
    reloadWifiRelay(): void {
      store._wifiRelayResource.reload();
    },
    updateWifiRelay: mutation<UpdateWifiRelayCommand>({
      request: (command) =>
        store._wifiRelaysApi.updateWifiRelay(command.wifiRelayId, toUpdateWifiRelayRequest(command)),
      onSuccess: () => store._wifiRelayResource.reload(),
      // the new address – a relay is known by it
      successMessage: (command) => ({
        key: 'wifiRelays.messages.updateWifiRelay',
        params: { ipAddress: command.ipAddress },
      }),
    }),
  })),
);
