import { provideZonelessChangeDetection, Signal, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { DeleteWifiRelayDialogState } from '../../components/delete-wifi-relay-dialog/delete-wifi-relay-dialog-modal.component';
import { DeleteWifiRelayDialogService } from '../../components/delete-wifi-relay-dialog/delete-wifi-relay-dialog.service';
import { NewWifiRelayFormComponent } from '../../components/new-wifi-relay-form/new-wifi-relay-form.component';
import { CreateWifiRelayCommand, DeleteWifiRelayResult, WifiRelay } from '../../wifi-relay.model';
import { WifiRelaysStore } from '../../wifi-relays.store';
import { WifiRelayListComponent } from './wifi-relay-list.component';

describe('WifiRelayListComponent', () => {
  const relay = (overrides: Partial<WifiRelay>): WifiRelay => ({
    id: 'relay',
    type: WifiRelayType.Shelly1Gen3,
    ipAddress: '192.168.10.1',
    socketName: null,
    createdAt: new Date(2026, 11, 25, 9, 15),
    ...overrides,
  });
  const wifiRelays: WifiRelay[] = [
    relay({ id: 'relay-31', ipAddress: '192.168.10.31', socketName: 'relay-kreissaege' }),
    relay({ id: 'relay-9', ipAddress: '192.168.10.9', type: WifiRelayType.Shelly1, socketName: 'relay-Laser' }),
    relay({ id: 'relay-100', ipAddress: '192.168.10.100', type: WifiRelayType.Shelly1 }),
  ];

  let fixture: ComponentFixture<WifiRelayListComponent>;
  let storeMock: {
    wifiRelays: WritableSignal<WifiRelay[]>;
    isLoading: WritableSignal<boolean>;
    hasLoadError: WritableSignal<boolean>;
    reloadWifiRelays: Mock;
    createWifiRelay: Mock & { isPending: WritableSignal<boolean> };
    deleteWifiRelay: Mock & { isPending: WritableSignal<boolean> };
    deleteWifiRelayResult: WritableSignal<DeleteWifiRelayResult | null>;
    clearDeleteWifiRelayResult: Mock;
  };
  let openDialog: Mock;
  let openDeleteDialog: Mock;

  beforeEach(async () => {
    storeMock = {
      wifiRelays: signal(wifiRelays),
      isLoading: signal(false),
      hasLoadError: signal(false),
      reloadWifiRelays: vi.fn(),
      createWifiRelay: Object.assign(vi.fn(), { isPending: signal(false) }),
      deleteWifiRelay: Object.assign(vi.fn(), { isPending: signal(false) }),
      deleteWifiRelayResult: signal(null),
      clearDeleteWifiRelayResult: vi.fn(),
    };
    openDialog = vi.fn();
    openDeleteDialog = vi.fn();

    await TestBed.configureTestingModule({
      imports: [WifiRelayListComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService(),
        { provide: WifiRelaysStore, useValue: storeMock },
        { provide: MatDialog, useValue: { open: openDialog } },
        { provide: DeleteWifiRelayDialogService, useValue: { open: openDeleteDialog } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WifiRelayListComponent);
    await fixture.whenStable();
  });

  function texts(selector: string): string[] {
    const elements: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll(selector);
    return Array.from(elements).map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  }

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector);
  }

  async function search(text: string): Promise<void> {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="search"]');
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('should load the relays on init and reload them on request', () => {
    expect(storeMock.reloadWifiRelays).toHaveBeenCalledOnce();

    query('schbar-page-header button[matIconButton]')?.click();

    expect(storeMock.reloadWifiRelays).toHaveBeenCalledTimes(2);
  });

  it('should count the relays in the subtitle', async () => {
    expect(query('.subtitle')?.textContent).toBe('wifiRelays.pages.wifiRelayList.subtitle');

    storeMock.wifiRelays.set([wifiRelays[0]]);
    await fixture.whenStable();

    expect(query('.subtitle')?.textContent).toBe('wifiRelays.pages.wifiRelayList.subtitleOne');
  });

  it('should show type, IP address and socket name, ordered numerically by IP address', () => {
    expect(texts('th')).toEqual([
      'wifiRelays.shared.wifiRelayProperties.type',
      'wifiRelays.shared.wifiRelayProperties.ipAddress',
      'wifiRelays.shared.wifiRelayProperties.socketName',
      'shared.table.actionsColumn',
    ]);
    expect(texts('tr[mat-row]')).toEqual([
      'wifiRelays.types.SHELLY_1 192.168.10.9 relay-Lasermore_horiz',
      'wifiRelays.types.SHELLY_1_GEN3 192.168.10.31 relay-kreissaegemore_horiz',
      'wifiRelays.types.SHELLY_1 192.168.10.100 –more_horiz',
    ]);
  });

  it('should link the IP address to the detail page', () => {
    expect(query('tr[mat-row] a.ip-address-link')?.getAttribute('href')).toBe('/wifi-relays/relay-9');
  });

  it('should open the detail page from the row', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    query('tr[mat-row]')?.click();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(['wifi-relays', 'relay-9']);
  });

  it('should not navigate a second time when the IP address link is clicked', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    query('tr[mat-row] a.ip-address-link')?.click();

    expect(navigate).not.toHaveBeenCalled();
    expect(navigateByUrl).toHaveBeenCalledOnce();
  });

  describe('row menu', () => {
    afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

    async function openMenu(): Promise<string[]> {
      query('tr[mat-row] schbar-row-menu button')?.click();
      await fixture.whenStable();
      return [...document.querySelectorAll('.mat-mdc-menu-item')].map((item) => item.textContent!.trim());
    }

    function clickMenuItem(index: number): void {
      document.querySelectorAll<HTMLElement>('.mat-mdc-menu-item')[index].click();
    }

    it('should name the menu by the IP address and offer details and delete', async () => {
      expect(query('tr[mat-row] schbar-row-menu button')?.getAttribute('aria-label')).toBe('shared.actions.rowMenu');

      expect(await openMenu()).toEqual([
        'arrow_forwardshared.actions.details',
        'deletewifiRelays.pages.wifiRelayDetails.actions.delete',
      ]);
      expect(document.querySelector('.mat-mdc-menu-item.danger-menu-item')?.textContent?.trim()).toBe(
        'deletewifiRelays.pages.wifiRelayDetails.actions.delete',
      );
    });

    it('should open the menu without opening the detail page', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

      await openMenu();

      expect(navigate).not.toHaveBeenCalled();
    });

    it('should open the detail page from "Details"', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await openMenu();

      clickMenuItem(0);

      expect(navigate).toHaveBeenCalledExactlyOnceWith(['wifi-relays', 'relay-9']);
    });

    describe('delete', () => {
      async function deleteFirstRelay(): Promise<{
        state: Signal<DeleteWifiRelayDialogState>;
        deleteConfirmed: (choice: { force: boolean }) => void;
      }> {
        await openMenu();
        clickMenuItem(1);
        const [viewModel, state, deleteConfirmed] = openDeleteDialog.mock.calls[0];
        expect(viewModel).toEqual({ type: WifiRelayType.Shelly1, ipAddress: '192.168.10.9' });
        return { state, deleteConfirmed };
      }

      it('should clear the last result and open the dialog with type and IP address of the row', async () => {
        await deleteFirstRelay();

        expect(storeMock.clearDeleteWifiRelayResult).toHaveBeenCalledOnce();
        expect(openDeleteDialog).toHaveBeenCalledOnce();
        expect(storeMock.clearDeleteWifiRelayResult.mock.invocationCallOrder[0]).toBeLessThan(
          openDeleteDialog.mock.invocationCallOrder[0],
        );
      });

      it('should let the dialog follow the request of the store', async () => {
        const { state } = await deleteFirstRelay();
        expect(state()).toBe('confirm');

        storeMock.deleteWifiRelay.isPending.set(true);
        expect(state()).toBe('deleting');

        storeMock.deleteWifiRelay.isPending.set(false);
        storeMock.deleteWifiRelayResult.set('notSwitchedOff');
        expect(state()).toBe('notSwitchedOff');

        storeMock.deleteWifiRelayResult.set('deleted');
        expect(state()).toBe('deleted');
      });

      it('should delete the relay of the row with the choice of the dialog', async () => {
        const { deleteConfirmed } = await deleteFirstRelay();

        deleteConfirmed({ force: false });
        deleteConfirmed({ force: true });

        expect(storeMock.deleteWifiRelay.mock.calls).toEqual([
          [{ wifiRelayId: 'relay-9', force: false }],
          [{ wifiRelayId: 'relay-9', force: true }],
        ]);
      });
    });
  });

  describe('search', () => {
    it('should search IP address and socket name, ignoring case', async () => {
      await search('LASER');
      expect(texts('tr[mat-row] .ip-address-link')).toEqual(['192.168.10.9']);

      await search('10.10');
      expect(texts('tr[mat-row] .ip-address-link')).toEqual(['192.168.10.100']);
    });

    it('should say when nothing is found and clear the search', async () => {
      await search('fraese');

      expect(query('table')).toBeNull();
      expect(texts('.no-results .title')).toEqual(['wifiRelays.pages.wifiRelayList.noResults.title']);
      expect(texts('.no-results .message')).toEqual(['wifiRelays.pages.wifiRelayList.noResults.message']);

      query('.search-field button')?.click();
      await fixture.whenStable();

      expect(texts('tr[mat-row]')).toHaveLength(3);
    });
  });

  describe('empty list', () => {
    beforeEach(async () => {
      storeMock.wifiRelays.set([]);
      await fixture.whenStable();
    });

    it('should explain what a relay is and offer to add one instead of the table', () => {
      expect(query('table')).toBeNull();
      expect(query('input[type="search"]')).toBeNull();
      expect(texts('schbar-empty-state .title')).toEqual(['wifiRelays.pages.wifiRelayList.empty.title']);
      expect(texts('schbar-empty-state .message')).toEqual(['wifiRelays.pages.wifiRelayList.empty.message']);
      expect(texts('schbar-empty-state button')).toEqual(['add wifiRelays.actions.addWifiRelay']);
    });

    it('should not show the empty state while loading or after a load error', async () => {
      storeMock.isLoading.set(true);
      await fixture.whenStable();
      expect(query('schbar-empty-state')).toBeNull();
      expect(query('mat-progress-bar')).not.toBeNull();

      storeMock.isLoading.set(false);
      storeMock.hasLoadError.set(true);
      await fixture.whenStable();
      expect(query('schbar-empty-state')).toBeNull();
      expect(query('.load-error')?.textContent).toBe('shared.errors.loadFailed');
    });

    it('should add a relay from the empty state', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(undefined) });

      query('schbar-empty-state button')?.click();

      expect(openDialog).toHaveBeenCalledOnce();
    });
  });

  describe('add', () => {
    const command: CreateWifiRelayCommand = { type: WifiRelayType.Shelly1Gen3, ipAddress: '192.168.10.42' };

    function clickAdd(): void {
      query('schbar-page-header button[matButton="filled"]')?.click();
    }

    it('should open the form with all relays for the IP address check and create the relay', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(command) });

      clickAdd();

      expect(openDialog).toHaveBeenCalledExactlyOnceWith(
        NewWifiRelayFormComponent,
        expect.objectContaining({ ...FORM_DIALOG_CONFIG, data: { existingWifiRelays: storeMock.wifiRelays } }),
      );
      expect(storeMock.createWifiRelay).toHaveBeenCalledExactlyOnceWith(command);
    });

    it('should not create a relay when the form is cancelled', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(undefined) });

      clickAdd();

      expect(storeMock.createWifiRelay).not.toHaveBeenCalled();
    });

    it('should disable adding while a relay is being created', async () => {
      storeMock.createWifiRelay.isPending.set(true);
      await fixture.whenStable();

      expect((query('schbar-page-header button[matButton="filled"]') as HTMLButtonElement).disabled).toBe(true);
    });
  });
});
