import { computed, inject } from '@angular/core';

import { signalStore, withComputed, withMethods, withProps } from '@ngrx/signals';

import { WifiRelaysApiService } from '../shared/api/wifi-relays/wifi-relays.api-service';
import { mutation } from '../shared/state/mutation';
import { toCreateWifiRelayRequest, toWifiRelay } from './wifi-relay.mapper';
import { CreateWifiRelayCommand } from './wifi-relay.model';

export const WifiRelaysStore = signalStore(
  { providedIn: 'root' },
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
    createWifiRelay: mutation<CreateWifiRelayCommand>({
      request: (command) => store._wifiRelaysApi.createWifiRelay(toCreateWifiRelayRequest(command)),
      onSuccess: () => store._wifiRelaysResource.reload(),
      // a relay is known by its IP address
      successMessage: (command) => ({
        key: 'wifiRelays.messages.createWifiRelay',
        params: { ipAddress: command.ipAddress },
      }),
    }),
  })),
);
