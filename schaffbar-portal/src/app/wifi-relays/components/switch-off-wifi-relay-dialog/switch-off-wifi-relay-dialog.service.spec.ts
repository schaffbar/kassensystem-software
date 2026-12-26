import { ApplicationRef, provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom, Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import {
  SwitchOffWifiRelayDialogModalComponent,
  SwitchOffWifiRelayDialogState,
  SwitchOffWifiRelayDialogViewModel,
} from './switch-off-wifi-relay-dialog-modal.component';
import { SwitchOffWifiRelayDialogService } from './switch-off-wifi-relay-dialog.service';

describe('SwitchOffWifiRelayDialogService', () => {
  const viewModel: SwitchOffWifiRelayDialogViewModel = { type: WifiRelayType.Shelly1Gen3, ipAddress: '192.168.10.41' };

  let service: SwitchOffWifiRelayDialogService;
  let state: WritableSignal<SwitchOffWifiRelayDialogState>;
  let switchOffConfirmed: Mock;
  let closed: Observable<void>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideTranslateService()] });
    service = TestBed.inject(SwitchOffWifiRelayDialogService);
    state = signal<SwitchOffWifiRelayDialogState>('confirm');
    switchOffConfirmed = vi.fn();
  });

  afterEach(() => TestBed.inject(MatDialog).closeAll());

  function openDialog(): SwitchOffWifiRelayDialogModalComponent {
    closed = service.open(viewModel, state, switchOffConfirmed);
    TestBed.tick();
    return TestBed.inject(MatDialog).openDialogs[0].componentInstance;
  }

  it('should open the modal as an alert dialog with the view model and follow the state of the request', () => {
    const modal = openDialog();
    expect(modal).toBeInstanceOf(SwitchOffWifiRelayDialogModalComponent);
    expect(modal.viewModel()).toEqual(viewModel);
    expect(modal.state()).toBe('confirm');
    expect(document.querySelector('mat-dialog-container')?.getAttribute('role')).toBe('alertdialog');

    state.set('notSwitchedOff');
    TestBed.tick();

    expect(modal.state()).toBe('notSwitchedOff');
  });

  it('should switch off on confirm and stay open', () => {
    const modal = openDialog();

    modal.confirmed.emit();
    TestBed.tick();

    expect(switchOffConfirmed).toHaveBeenCalledOnce();
    expect(TestBed.inject(MatDialog).openDialogs).toHaveLength(1);
  });

  it('should close on cancel without switching off and tell the caller', async () => {
    const modal = openDialog();
    const afterClosed = firstValueFrom(closed);

    modal.cancelled.emit();
    await afterClosed;

    expect(switchOffConfirmed).not.toHaveBeenCalled();
  });

  it('should stay open after a failure and close by itself once the relay is off', async () => {
    openDialog();
    const dialogRef = TestBed.inject(MatDialog).openDialogs[0];
    const close = vi.spyOn(dialogRef, 'close');

    state.set('failed');
    TestBed.tick();
    expect(close).not.toHaveBeenCalled();

    state.set('switchedOff');
    TestBed.tick();
    expect(close).toHaveBeenCalledOnce();
  });

  it('should keep the focus in the dialog while switchingOff, so a click outside finds no disabled "Abbrechen"', async () => {
    openDialog();
    await TestBed.inject(ApplicationRef).whenStable();
    const warn = vi.spyOn(console, 'warn');

    state.set('switchingOff');
    TestBed.tick();
    document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
    TestBed.tick();

    expect(document.querySelector('mat-dialog-container')?.contains(document.activeElement)).toBe(true);
    expect(warn).not.toHaveBeenCalled();
    expect(TestBed.inject(MatDialog).openDialogs).toHaveLength(1);
    warn.mockRestore();
  });
});
