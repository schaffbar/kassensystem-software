import { provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { UpdateWifiRelayFormComponent } from '../../components/update-wifi-relay-form/update-wifi-relay-form.component';
import { WifiRelaySettingsComponent } from '../../components/wifi-relay-settings/wifi-relay-settings.component';
import { UpdateWifiRelayCommand, WifiRelay } from '../../wifi-relay.model';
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

  let fixture: ComponentFixture<WifiRelayDetailComponent>;
  let storeMock: {
    wifiRelay: WritableSignal<WifiRelay | null>;
    isLoading: WritableSignal<boolean>;
    hasLoadError: WritableSignal<boolean>;
    isNotFound: WritableSignal<boolean>;
    setWifiRelayId: Mock;
    reloadWifiRelay: Mock;
    updateWifiRelay: Mock;
  };
  let wifiRelaysStoreMock: {
    wifiRelays: WritableSignal<WifiRelay[]>;
    reloadWifiRelays: Mock;
  };
  let openDialog: Mock;

  beforeEach(async () => {
    storeMock = {
      wifiRelay: signal(wifiRelay),
      isLoading: signal(false),
      hasLoadError: signal(false),
      isNotFound: signal(false),
      setWifiRelayId: vi.fn(),
      reloadWifiRelay: vi.fn(),
      updateWifiRelay: vi.fn(),
    };
    wifiRelaysStoreMock = {
      wifiRelays: signal([wifiRelay, { ...wifiRelay, id: 'relay-2', ipAddress: '192.168.10.42' }]),
      reloadWifiRelays: vi.fn(),
    };
    openDialog = vi.fn();

    await TestBed.configureTestingModule({
      imports: [WifiRelayDetailComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService(),
        { provide: MatDialog, useValue: { open: openDialog } },
        { provide: WifiRelaysStore, useValue: wifiRelaysStoreMock },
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

  function query(selector: string): HTMLElement | null {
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
