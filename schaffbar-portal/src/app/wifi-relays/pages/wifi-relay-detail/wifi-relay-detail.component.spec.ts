import { provideZonelessChangeDetection, Signal, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { WifiRelayState } from '../../../shared/models/wifi-relay-state';
import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import {
  DeleteWifiRelayDialogChoice,
  DeleteWifiRelayDialogState,
} from '../../components/delete-wifi-relay-dialog/delete-wifi-relay-dialog-modal.component';
import { DeleteWifiRelayDialogService } from '../../components/delete-wifi-relay-dialog/delete-wifi-relay-dialog.service';
import { SwitchOffWifiRelayDialogState } from '../../components/switch-off-wifi-relay-dialog/switch-off-wifi-relay-dialog-modal.component';
import { SwitchOffWifiRelayDialogService } from '../../components/switch-off-wifi-relay-dialog/switch-off-wifi-relay-dialog.service';
import { UpdateWifiRelayFormComponent } from '../../components/update-wifi-relay-form/update-wifi-relay-form.component';
import { WifiRelayConnectionTestBannerComponent } from '../../components/wifi-relay-connection-test-banner/wifi-relay-connection-test-banner.component';
import { WifiRelaySettingsComponent } from '../../components/wifi-relay-settings/wifi-relay-settings.component';
import { WifiRelayStateCardComponent } from '../../components/wifi-relay-state-card/wifi-relay-state-card.component';
import {
  DeleteWifiRelayResult,
  SwitchOffWifiRelayResult,
  UpdateWifiRelayCommand,
  WifiRelay,
  WifiRelayConnectionTest,
  WifiRelayCurrentState,
} from '../../wifi-relay.model';
import { WifiRelaysStore } from '../../wifi-relays.store';
import { WifiRelayDetailComponent } from './wifi-relay-detail.component';
import { WifiRelayDetailStore } from './wifi-relay-detail.store';

describe('WifiRelayDetailComponent', () => {
  const wifiRelay: WifiRelay = {
    id: 'relay-1',
    type: WifiRelayType.Shelly1Gen3,
    ipAddress: '192.168.10.41',
    socketName: 'relay-fraese',
    createdAt: new Date(2026, 11, 25, 9, 15),
  };
  const at = (minutes: number) => new Date(2026, 11, 26, 15, minutes);

  let fixture: ComponentFixture<WifiRelayDetailComponent>;
  let storeMock: {
    wifiRelay: WritableSignal<WifiRelay | null>;
    isLoading: WritableSignal<boolean>;
    hasLoadError: WritableSignal<boolean>;
    isNotFound: WritableSignal<boolean>;
    currentWifiRelayState: WritableSignal<WifiRelayCurrentState | null>;
    isQueryingWifiRelayState: WritableSignal<boolean>;
    hasWifiRelayStateLoadError: WritableSignal<boolean>;
    wifiRelayConnectionTest: WritableSignal<WifiRelayConnectionTest | null>;
    isTestingWifiRelayConnection: WritableSignal<boolean>;
    setWifiRelayId: Mock;
    reloadWifiRelay: Mock;
    reloadWifiRelayState: Mock;
    testWifiRelayConnection: Mock;
    updateWifiRelay: Mock;
    canSwitchOffWifiRelay: WritableSignal<boolean>;
    switchOffWifiRelay: Mock & { isPending: WritableSignal<boolean> };
    switchOffWifiRelayResult: WritableSignal<SwitchOffWifiRelayResult | null>;
    clearSwitchOffWifiRelayResult: Mock;
    deleteWifiRelay: Mock & { isPending: WritableSignal<boolean> };
    deleteWifiRelayResult: WritableSignal<DeleteWifiRelayResult | null>;
    clearDeleteWifiRelayResult: Mock;
  };
  let wifiRelaysStoreMock: {
    wifiRelays: WritableSignal<WifiRelay[]>;
    reloadWifiRelays: Mock;
  };
  let openDialog: Mock;
  let openSwitchOffDialog: Mock;
  let openDeleteDialog: Mock;

  beforeEach(async () => {
    storeMock = {
      wifiRelay: signal(wifiRelay),
      isLoading: signal(false),
      hasLoadError: signal(false),
      isNotFound: signal(false),
      currentWifiRelayState: signal({ state: WifiRelayState.On, askedAt: at(40) }),
      isQueryingWifiRelayState: signal(false),
      hasWifiRelayStateLoadError: signal(false),
      wifiRelayConnectionTest: signal(null),
      isTestingWifiRelayConnection: signal(false),
      setWifiRelayId: vi.fn(),
      reloadWifiRelay: vi.fn(),
      reloadWifiRelayState: vi.fn(),
      testWifiRelayConnection: vi.fn(),
      updateWifiRelay: vi.fn(),
      canSwitchOffWifiRelay: signal(true),
      switchOffWifiRelay: Object.assign(vi.fn(), { isPending: signal(false) }),
      switchOffWifiRelayResult: signal(null),
      clearSwitchOffWifiRelayResult: vi.fn(),
      deleteWifiRelay: Object.assign(vi.fn(), { isPending: signal(false) }),
      deleteWifiRelayResult: signal(null),
      clearDeleteWifiRelayResult: vi.fn(),
    };
    wifiRelaysStoreMock = {
      wifiRelays: signal([wifiRelay, { ...wifiRelay, id: 'relay-2', ipAddress: '192.168.10.42' }]),
      reloadWifiRelays: vi.fn(),
    };
    openDialog = vi.fn();
    openSwitchOffDialog = vi.fn();
    openDeleteDialog = vi.fn();

    await TestBed.configureTestingModule({
      imports: [WifiRelayDetailComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService(),
        { provide: MatDialog, useValue: { open: openDialog } },
        { provide: WifiRelaysStore, useValue: wifiRelaysStoreMock },
        { provide: SwitchOffWifiRelayDialogService, useValue: { open: openSwitchOffDialog } },
        { provide: DeleteWifiRelayDialogService, useValue: { open: openDeleteDialog } },
      ],
    })
      .overrideComponent(WifiRelayDetailComponent, {
        set: { providers: [{ provide: WifiRelayDetailStore, useValue: storeMock }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(WifiRelayDetailComponent);
    fixture.componentRef.setInput('id', 'relay-1');
    await fixture.whenStable();
  });

  function query<T extends HTMLElement = HTMLElement>(selector: string): T | null {
    return fixture.nativeElement.querySelector(selector);
  }

  function text(selector: string): string | undefined {
    return query(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function child<T>(component: new (...args: never[]) => T): T {
    return fixture.debugElement.query(By.directive(component)).componentInstance;
  }

  it('should load the relay of the route and all relays for the IP address check', () => {
    expect(storeMock.setWifiRelayId).toHaveBeenCalledOnce();
    expect(wifiRelaysStoreMock.reloadWifiRelays).toHaveBeenCalledOnce();
  });

  it('should reload the relay and the list', () => {
    query('schbar-page-header button[matIconButton]')?.click();

    expect(storeMock.reloadWifiRelay).toHaveBeenCalledOnce();
    expect(wifiRelaysStoreMock.reloadWifiRelays).toHaveBeenCalledTimes(2);
  });

  it('should show the IP address as title with type and socket name and link back to the list', () => {
    expect(text('h1')).toBe('192.168.10.41');
    expect(query('h1')?.classList).toContain('mono');
    expect(text('.icon-tile mat-icon')).toBe('wifi');
    expect(text('schbar-status-badge .label')).toBe('wifiRelays.types.SHELLY_1_GEN3');
    expect(query('schbar-status-badge mat-icon')).toBeNull();
    expect(text('.meta .socket-name')).toBe('relay-fraese');
    expect(query('.breadcrumbs a')?.getAttribute('href')).toBe('/wifi-relays');
    expect(text('.breadcrumbs [aria-current="page"]')).toBe('192.168.10.41');
  });

  it('should show a dash in the header without a socket name', async () => {
    storeMock.wifiRelay.set({ ...wifiRelay, socketName: null });
    await fixture.whenStable();

    expect(text('.meta .socket-name')).toBe('–');
  });

  it('should pass the relay to the settings card', () => {
    expect(child(WifiRelaySettingsComponent).wifiRelaySettings()).toBe(wifiRelay);
  });

  it('should show the test banner, the state card, the settings card and the danger zone one below the other', async () => {
    storeMock.isTestingWifiRelayConnection.set(true);
    await fixture.whenStable();

    const cards = [...fixture.nativeElement.querySelectorAll('.detail-layout > *')].map(
      (element: Element) => element.tagName,
    );
    expect(cards).toEqual([
      'SCHBAR-WIFI-RELAY-CONNECTION-TEST-BANNER',
      'SCHBAR-WIFI-RELAY-STATE-CARD',
      'SCHBAR-WIFI-RELAY-SETTINGS',
      'SCHBAR-DANGER-ZONE',
    ]);
  });

  describe('current state', () => {
    it('should pass the current state and the output of the type to the card', () => {
      expect(child(WifiRelayStateCardComponent).wifiRelayStateCard()).toEqual({
        state: WifiRelayState.On,
        askedAt: at(40),
        output: 'switch',
        isQuerying: false,
        hasLoadError: false,
        showsUnknownHint: false,
        showsSwitchOff: true,
      });
    });

    it('should pass a first query without an answer', async () => {
      storeMock.wifiRelay.set({ ...wifiRelay, type: WifiRelayType.Shelly1 });
      storeMock.currentWifiRelayState.set(null);
      storeMock.isQueryingWifiRelayState.set(true);
      storeMock.canSwitchOffWifiRelay.set(false);
      await fixture.whenStable();

      expect(child(WifiRelayStateCardComponent).wifiRelayStateCard()).toEqual({
        state: null,
        askedAt: null,
        output: 'relay',
        isQuerying: true,
        hasLoadError: false,
        showsUnknownHint: false,
        showsSwitchOff: false,
      });
    });

    it('should pass a failed state query', async () => {
      storeMock.currentWifiRelayState.set(null);
      storeMock.hasWifiRelayStateLoadError.set(true);
      await fixture.whenStable();

      expect(child(WifiRelayStateCardComponent).wifiRelayStateCard().hasLoadError).toBe(true);
    });

    it('should explain a relay that does not answer while no offline test result says it', async () => {
      storeMock.currentWifiRelayState.set({ state: WifiRelayState.Unreachable, askedAt: at(40) });
      await fixture.whenStable();

      expect(child(WifiRelayStateCardComponent).wifiRelayStateCard().showsUnknownHint).toBe(true);
    });

    it('should leave the explanation to the offline test result', async () => {
      storeMock.currentWifiRelayState.set({ state: WifiRelayState.Unreachable, askedAt: at(43) });
      storeMock.wifiRelayConnectionTest.set({
        state: WifiRelayState.Unreachable,
        responseTimeInMillis: null,
        testedAt: at(43),
      });
      await fixture.whenStable();

      expect(child(WifiRelayStateCardComponent).wifiRelayStateCard().showsUnknownHint).toBe(false);
    });

    it('should hide the explanation while a test runs', async () => {
      storeMock.currentWifiRelayState.set({ state: WifiRelayState.Unreachable, askedAt: at(40) });
      storeMock.isTestingWifiRelayConnection.set(true);
      await fixture.whenStable();

      expect(child(WifiRelayStateCardComponent).wifiRelayStateCard().showsUnknownHint).toBe(false);
    });

    it('should ask the state again', () => {
      child(WifiRelayStateCardComponent).stateQueryRequested.emit();

      expect(storeMock.reloadWifiRelayState).toHaveBeenCalledOnce();
    });
  });

  describe('connection test', () => {
    const testButton = () => query<HTMLButtonElement>('.connection-test-button');
    const banner = () => fixture.debugElement.query(By.directive(WifiRelayConnectionTestBannerComponent));

    it('should test the connection from the header', () => {
      expect(text('.connection-test-button')).toBe(
        'monitor_heart wifiRelays.pages.wifiRelayDetails.actions.testConnection',
      );
      expect(testButton()?.disabled).toBe(false);

      testButton()?.click();

      expect(storeMock.testWifiRelayConnection).toHaveBeenCalledOnce();
    });

    it('should show no banner before the first test', () => {
      expect(banner()).toBeNull();
    });

    it('should say that the test runs', async () => {
      storeMock.isTestingWifiRelayConnection.set(true);
      await fixture.whenStable();

      expect(testButton()?.disabled).toBe(true);
      expect(testButton()?.getAttribute('aria-busy')).toBe('true');
      expect(query('.connection-test-button mat-spinner')).not.toBeNull();
      expect(text('.connection-test-button')).toBe('wifiRelays.pages.wifiRelayDetails.actions.testingConnection');
      expect(child(WifiRelayConnectionTestBannerComponent).wifiRelayConnectionTestBanner()).toEqual({
        result: 'testing',
      });
    });

    it('should pass an answer of the relay as online', async () => {
      storeMock.wifiRelayConnectionTest.set({ state: WifiRelayState.Off, responseTimeInMillis: 38, testedAt: at(42) });
      await fixture.whenStable();

      expect(child(WifiRelayConnectionTestBannerComponent).wifiRelayConnectionTestBanner()).toEqual({
        result: 'online',
        responseTimeInMillis: 38,
        testedAt: at(42),
      });
    });

    it('should pass a relay that does not answer as offline with its IP address', async () => {
      storeMock.wifiRelayConnectionTest.set({
        state: WifiRelayState.Unreachable,
        responseTimeInMillis: null,
        testedAt: at(43),
      });
      await fixture.whenStable();

      expect(child(WifiRelayConnectionTestBannerComponent).wifiRelayConnectionTestBanner()).toEqual({
        result: 'offline',
        testedAt: at(43),
        ipAddress: '192.168.10.41',
      });
    });

    it('should test again from the banner', async () => {
      storeMock.wifiRelayConnectionTest.set({
        state: WifiRelayState.Unreachable,
        responseTimeInMillis: null,
        testedAt: at(43),
      });
      await fixture.whenStable();

      child(WifiRelayConnectionTestBannerComponent).connectionTestRequested.emit();

      expect(storeMock.testWifiRelayConnection).toHaveBeenCalledOnce();
    });
  });

  describe('edit', () => {
    const command: UpdateWifiRelayCommand = {
      wifiRelayId: 'relay-1',
      type: WifiRelayType.Shelly1,
      ipAddress: '192.168.10.44',
    };

    it('should open the form from the settings card with all relays and update the relay', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(command) });

      child(WifiRelaySettingsComponent).editRequested.emit();

      expect(openDialog).toHaveBeenCalledExactlyOnceWith(
        UpdateWifiRelayFormComponent,
        expect.objectContaining({
          ...FORM_DIALOG_CONFIG,
          data: { wifiRelay, existingWifiRelays: wifiRelaysStoreMock.wifiRelays },
        }),
      );
      expect(storeMock.updateWifiRelay).toHaveBeenCalledExactlyOnceWith(command);
    });

    it('should open the form from the header', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(command) });

      query('schbar-page-header .actions button[matButton]')?.click();

      expect(storeMock.updateWifiRelay).toHaveBeenCalledExactlyOnceWith(command);
    });

    it('should not update the relay when the form is cancelled', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(undefined) });

      child(WifiRelaySettingsComponent).editRequested.emit();

      expect(storeMock.updateWifiRelay).not.toHaveBeenCalled();
    });
  });

  describe('switch off', () => {
    let closed: Subject<void>;

    beforeEach(() => {
      closed = new Subject<void>();
      openSwitchOffDialog.mockReturnValue(closed);
    });

    function switchOff(): { state: Signal<SwitchOffWifiRelayDialogState>; switchOffConfirmed: () => void } {
      child(WifiRelayStateCardComponent).switchOffRequested.emit();
      const [viewModel, state, switchOffConfirmed] = openSwitchOffDialog.mock.calls[0];
      expect(viewModel).toEqual({ type: WifiRelayType.Shelly1Gen3, ipAddress: '192.168.10.41' });
      return { state, switchOffConfirmed };
    }

    it('should clear the last result and open the dialog with type and IP address from the state card', () => {
      switchOff();

      expect(storeMock.clearSwitchOffWifiRelayResult).toHaveBeenCalledOnce();
      expect(storeMock.clearSwitchOffWifiRelayResult.mock.invocationCallOrder[0]).toBeLessThan(
        openSwitchOffDialog.mock.invocationCallOrder[0],
      );
    });

    it('should let the dialog follow the request of the store and switch the relay off', () => {
      const { state, switchOffConfirmed } = switchOff();
      expect(state()).toBe('confirm');

      storeMock.switchOffWifiRelay.isPending.set(true);
      expect(state()).toBe('switchingOff');
      storeMock.switchOffWifiRelay.isPending.set(false);
      storeMock.switchOffWifiRelayResult.set('notSwitchedOff');
      expect(state()).toBe('notSwitchedOff');
      storeMock.switchOffWifiRelayResult.set('switchedOff');
      expect(state()).toBe('switchedOff');

      switchOffConfirmed();
      expect(storeMock.switchOffWifiRelay).toHaveBeenCalledExactlyOnceWith({ wifiRelayId: 'relay-1' });
    });

    it.each(['notSwitchedOff', 'failed'] as const)(
      'should ask the state again when the dialog closes after %s',
      (result) => {
        switchOff();
        storeMock.switchOffWifiRelayResult.set(result);

        closed.next();

        expect(storeMock.reloadWifiRelayState).toHaveBeenCalledOnce();
      },
    );

    it('should ask nothing when the dialog closes before any attempt or after switching off', () => {
      switchOff();
      closed.next();

      storeMock.switchOffWifiRelayResult.set('switchedOff');
      closed.next();

      expect(storeMock.reloadWifiRelayState).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

    function openedDeleteDialog(): {
      state: Signal<DeleteWifiRelayDialogState>;
      deleteConfirmed: (choice: DeleteWifiRelayDialogChoice) => void;
    } {
      const [viewModel, state, deleteConfirmed] = openDeleteDialog.mock.calls[0];
      expect(viewModel).toEqual({ type: WifiRelayType.Shelly1Gen3, ipAddress: '192.168.10.41' });
      return { state, deleteConfirmed };
    }

    it('should offer deleting in the danger zone', () => {
      expect(text('schbar-danger-zone p')).toBe('wifiRelays.pages.wifiRelayDetails.hints.dangerZone');
      const button = query('schbar-danger-zone button');
      expect(button?.textContent?.trim()).toBe('wifiRelays.pages.wifiRelayDetails.actions.delete');
      expect(button?.classList).toContain('danger-button');

      button?.click();

      expect(storeMock.clearDeleteWifiRelayResult).toHaveBeenCalledOnce();
      expect(openDeleteDialog).toHaveBeenCalledOnce();
      expect(storeMock.clearDeleteWifiRelayResult.mock.invocationCallOrder[0]).toBeLessThan(
        openDeleteDialog.mock.invocationCallOrder[0],
      );
    });

    it('should offer the same in the ⋯ menu of the header', async () => {
      const menuButton = query('schbar-page-header schbar-row-menu button');
      expect(menuButton?.getAttribute('aria-label')).toBe('shared.actions.rowMenu');
      menuButton?.click();
      await fixture.whenStable();

      const items = [...document.querySelectorAll<HTMLElement>('.mat-mdc-menu-item')];
      expect(items.map((item) => item.textContent?.trim())).toEqual([
        'deletewifiRelays.pages.wifiRelayDetails.actions.delete',
      ]);
      expect(items[0].classList).toContain('danger-menu-item');

      items[0].click();

      expect(openDeleteDialog).toHaveBeenCalledOnce();
      openedDeleteDialog();
    });

    it('should let the dialog follow the request of the store and delete with its choice', () => {
      query('schbar-danger-zone button')?.click();
      const { state, deleteConfirmed } = openedDeleteDialog();
      expect(state()).toBe('confirm');

      storeMock.deleteWifiRelay.isPending.set(true);
      expect(state()).toBe('deleting');
      storeMock.deleteWifiRelay.isPending.set(false);
      storeMock.deleteWifiRelayResult.set('failed');
      expect(state()).toBe('failed');

      deleteConfirmed({ force: false });
      deleteConfirmed({ force: true });

      expect(storeMock.deleteWifiRelay.mock.calls).toEqual([
        [{ wifiRelayId: 'relay-1', force: false }],
        [{ wifiRelayId: 'relay-1', force: true }],
      ]);
    });
  });

  describe('loading and errors', () => {
    beforeEach(async () => {
      storeMock.wifiRelay.set(null);
      await fixture.whenStable();
    });

    it('should show the progress bar while loading', async () => {
      storeMock.isLoading.set(true);
      await fixture.whenStable();

      expect(query('mat-progress-bar')).not.toBeNull();
      expect(query('schbar-page-header')).toBeNull();
    });

    it('should show the load error line', async () => {
      storeMock.hasLoadError.set(true);
      await fixture.whenStable();

      expect(text('.load-error')).toBe('shared.errors.loadFailed');
      expect(query('.not-found')).toBeNull();
    });

    it('should say that an unknown relay is not there and lead back to the list', async () => {
      storeMock.isNotFound.set(true);
      await fixture.whenStable();

      expect(query('.load-error')).toBeNull();
      expect(query('h1')).toBeNull();
      expect(query('.breadcrumbs a')?.getAttribute('href')).toBe('/wifi-relays');
      expect(text('.not-found .title')).toBe('wifiRelays.pages.wifiRelayDetails.notFound.title');
      expect(text('.not-found .message')).toBe('wifiRelays.pages.wifiRelayDetails.notFound.message');
      expect(text('.not-found a')).toBe('arrow_back wifiRelays.pages.wifiRelayDetails.notFound.backToList');
      expect(query('.not-found a')?.getAttribute('href')).toBe('/wifi-relays');
      // as wide as the card „Einstellungen“ of a loaded relay
      expect(query('.detail-layout > .not-found')).not.toBeNull();
    });
  });
});
