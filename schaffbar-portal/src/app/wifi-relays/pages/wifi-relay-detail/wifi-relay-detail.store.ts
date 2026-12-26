import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';

import { patchState, signalMethod, signalStore, withComputed, withMethods, withProps, withState } from '@ngrx/signals';

import { ROUTE } from '../../../app.routes';
import { problemCodeOf } from '../../../shared/api/problem-code';
import { WifiRelaysApiService } from '../../../shared/api/wifi-relays/wifi-relays.api-service';
import { mutation } from '../../../shared/state/mutation';
import {
  toUpdateWifiRelayRequest,
  toWifiRelay,
  toWifiRelayConnectionTest,
  toWifiRelayStateReading,
} from '../../wifi-relay.mapper';
import {
  canSwitchOffWifiRelay,
  currentWifiRelayState,
  DeleteWifiRelayCommand,
  DeleteWifiRelayResult,
  SwitchOffWifiRelayCommand,
  SwitchOffWifiRelayResult,
  toFailedWifiRelayResult,
  UpdateWifiRelayCommand,
} from '../../wifi-relay.model';

interface WifiRelayDetailState {
  wifiRelayId: string | null;
  // the connection test asks the relay only on a click; false again after a saved edit removes its result
  isConnectionTestRequested: boolean;
  // followed by the open switch-off and delete dialogs; cleared by the caller before it opens the dialog
  switchOffWifiRelayResult: SwitchOffWifiRelayResult | null;
  deleteWifiRelayResult: DeleteWifiRelayResult | null;
}

export const WifiRelayDetailStore = signalStore(
  withState<WifiRelayDetailState>({
    wifiRelayId: null,
    isConnectionTestRequested: false,
    switchOffWifiRelayResult: null,
    deleteWifiRelayResult: null,
  }),
  withProps((store) => {
    const wifiRelaysApi = inject(WifiRelaysApiService);
    return {
      _wifiRelaysApi: wifiRelaysApi,
      _router: inject(Router),
      // (re)loads whenever the id changes
      _wifiRelayResource: wifiRelaysApi.wifiRelayResource(store.wifiRelayId),
      // asked live together with the relay – the page shows the relay without waiting for it
      _wifiRelayStateResource: wifiRelaysApi.wifiRelayStateResource(store.wifiRelayId),
      // displayed data, but only after the first click: no request until then, every further test is a reload()
      _wifiRelayConnectionTestResource: wifiRelaysApi.wifiRelayConnectionTestResource(() =>
        store.isConnectionTestRequested() ? store.wifiRelayId() : null,
      ),
    };
  }),
  withComputed(({ _wifiRelayResource, _wifiRelayStateResource, _wifiRelayConnectionTestResource }) => {
    // an unknown id (deleted, an old link) is no load error: the page says it is not there and leads back to the list
    const isNotFound = computed(() => {
      const error = _wifiRelayResource.error();
      return error instanceof HttpErrorResponse && error.status === HttpStatusCode.NotFound;
    });
    // hasValue() stays true while reloading, so the card keeps the last state while it asks again
    const wifiRelayStateReading = computed(() =>
      _wifiRelayStateResource.hasValue() ? toWifiRelayStateReading(_wifiRelayStateResource.value()) : null,
    );
    const wifiRelayConnectionTest = computed(() =>
      _wifiRelayConnectionTestResource.hasValue()
        ? toWifiRelayConnectionTest(_wifiRelayConnectionTestResource.value())
        : null,
    );
    const current = computed(() => currentWifiRelayState(wifiRelayStateReading(), wifiRelayConnectionTest()));
    return {
      // hasValue() stays true while reloading, so the page keeps showing the relay instead of flickering
      wifiRelay: computed(() => (_wifiRelayResource.hasValue() ? toWifiRelay(_wifiRelayResource.value()) : null)),
      // the relay only – asking the relay itself takes up to the backend's timeouts and must not hold up the page
      isLoading: computed(() => _wifiRelayResource.isLoading()),
      isNotFound,
      hasLoadError: computed(() => !!_wifiRelayResource.error() && !isNotFound()),
      currentWifiRelayState: current,
      canSwitchOffWifiRelay: computed(() => canSwitchOffWifiRelay(current())),
      isQueryingWifiRelayState: computed(() => _wifiRelayStateResource.isLoading()),
      hasWifiRelayStateLoadError: computed(() => !!_wifiRelayStateResource.error()),
      wifiRelayConnectionTest,
      isTestingWifiRelayConnection: computed(() => _wifiRelayConnectionTestResource.isLoading()),
    };
  }),
  withMethods((store) => ({
    setWifiRelayId: signalMethod<string>((wifiRelayId) => {
      patchState(store, { wifiRelayId, isConnectionTestRequested: false });
    }),
    // not the connection test – it runs only on a click, and its banner keeps its own time
    reloadWifiRelay(): void {
      store._wifiRelayResource.reload();
      store._wifiRelayStateResource.reload();
    },
    reloadWifiRelayState(): void {
      store._wifiRelayStateResource.reload();
    },
    clearSwitchOffWifiRelayResult(): void {
      patchState(store, { switchOffWifiRelayResult: null });
    },
    clearDeleteWifiRelayResult(): void {
      patchState(store, { deleteWifiRelayResult: null });
    },
    testWifiRelayConnection(): void {
      // a running test is not started again – reload() would cancel it and ask the relay a second time
      if (store.isTestingWifiRelayConnection()) return;
      if (store.isConnectionTestRequested()) {
        store._wifiRelayConnectionTestResource.reload();
      } else {
        patchState(store, { isConnectionTestRequested: true });
      }
    },
    // the state and a test result belong to the address and type shown – after a change both would be of the old ones,
    // so the card asks as on opening ("Wird abgefragt …", decided 2026-12-26) instead of keeping the old state
    updateWifiRelay: mutation<UpdateWifiRelayCommand>({
      request: (command) =>
        store._wifiRelaysApi.updateWifiRelay(command.wifiRelayId, toUpdateWifiRelayRequest(command)),
      onSuccess: () => {
        store._wifiRelayResource.reload();
        store._wifiRelayStateResource.set(undefined);
        store._wifiRelayStateResource.reload();
        patchState(store, { isConnectionTestRequested: false });
      },
      // the new address – a relay is known by it
      successMessage: (command) => ({
        key: 'wifiRelays.messages.updateWifiRelay',
        params: { ipAddress: command.ipAddress },
      }),
    }),
  })),
  // the dialogs stay open and show the result; their requests have no snackbar of the error interceptor
  withMethods((store) => ({
    // a command returns nothing – the tile shows what the relay says when asked again, with the time of that answer
    switchOffWifiRelay: mutation<SwitchOffWifiRelayCommand>({
      request: (command) => store._wifiRelaysApi.switchOffWifiRelay(command.wifiRelayId),
      onSuccess: () => {
        patchState(store, { switchOffWifiRelayResult: 'switchedOff' });
        store._wifiRelayStateResource.reload();
      },
      onError: (error) =>
        patchState(store, { switchOffWifiRelayResult: toFailedWifiRelayResult(problemCodeOf(error)) }),
      successMessage: () => ({
        key: 'wifiRelays.messages.switchOffWifiRelay',
        params: { ipAddress: store.wifiRelay()?.ipAddress ?? '' },
      }),
    }),
    deleteWifiRelay: mutation<DeleteWifiRelayCommand>({
      request: (command) => store._wifiRelaysApi.deleteWifiRelay(command.wifiRelayId, command.force),
      onSuccess: () => {
        patchState(store, { deleteWifiRelayResult: 'deleted' });
        void store._router.navigate([ROUTE.WIFI_RELAYS]);
      },
      onError: (error) => patchState(store, { deleteWifiRelayResult: toFailedWifiRelayResult(problemCodeOf(error)) }),
      successMessage: () => ({
        key: 'wifiRelays.messages.deleteWifiRelay',
        params: { ipAddress: store.wifiRelay()?.ipAddress ?? '' },
      }),
    }),
  })),
);
