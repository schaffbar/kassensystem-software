import { ApplicationRef, provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import {
  DeleteWifiRelayDialogModalComponent,
  DeleteWifiRelayDialogState,
  DeleteWifiRelayDialogViewModel,
} from './delete-wifi-relay-dialog-modal.component';
import { DeleteWifiRelayDialogService } from './delete-wifi-relay-dialog.service';

describe('DeleteWifiRelayDialogService', () => {
  const viewModel: DeleteWifiRelayDialogViewModel = { type: WifiRelayType.Shelly1, ipAddress: '192.168.10.60' };

  let service: DeleteWifiRelayDialogService;
  let state: WritableSignal<DeleteWifiRelayDialogState>;
  let deleteConfirmed: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideTranslateService()] });
    service = TestBed.inject(DeleteWifiRelayDialogService);
    state = signal<DeleteWifiRelayDialogState>('confirm');
    deleteConfirmed = vi.fn();
  });

  afterEach(() => TestBed.inject(MatDialog).closeAll());

  function openDialog(): DeleteWifiRelayDialogModalComponent {
    service.open(viewModel, state, deleteConfirmed);
    TestBed.tick();
    return TestBed.inject(MatDialog).openDialogs[0].componentInstance;
  }

  it('should open the modal as an alert dialog with the view model and follow the state of the request', () => {
    const modal = openDialog();
    expect(modal).toBeInstanceOf(DeleteWifiRelayDialogModalComponent);
    expect(modal.viewModel()).toEqual(viewModel);
    expect(modal.state()).toBe('confirm');
    expect(document.querySelector('mat-dialog-container')?.getAttribute('role')).toBe('alertdialog');

    state.set('notSwitchedOff');
    TestBed.tick();

    expect(modal.state()).toBe('notSwitchedOff');
  });

  it('should pass the choice on and stay open', () => {
    const modal = openDialog();

    modal.confirmed.emit({ force: true });
    TestBed.tick();

    expect(deleteConfirmed).toHaveBeenCalledExactlyOnceWith({ force: true });
    expect(TestBed.inject(MatDialog).openDialogs).toHaveLength(1);
  });

  it('should close on cancel without deleting', async () => {
    const modal = openDialog();
    const closed = firstValueFrom(TestBed.inject(MatDialog).openDialogs[0].afterClosed());

    modal.cancelled.emit();
    await closed;

    expect(deleteConfirmed).not.toHaveBeenCalled();
  });

  it('should stay open after a failure and close by itself once the relay is deleted', () => {
    openDialog();
    const dialogRef = TestBed.inject(MatDialog).openDialogs[0];
    const close = vi.spyOn(dialogRef, 'close');

    state.set('notSwitchedOff');
    TestBed.tick();
    expect(close).not.toHaveBeenCalled();

    state.set('deleted');
    TestBed.tick();
    expect(close).toHaveBeenCalledOnce();
  });

  it('should keep the focus in the dialog while deleting, so a click outside finds no disabled "Abbrechen"', async () => {
    openDialog();
    await TestBed.inject(ApplicationRef).whenStable();
    const warn = vi.spyOn(console, 'warn');

    state.set('deleting');
    TestBed.tick();
    document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
    TestBed.tick();

    expect(document.querySelector('mat-dialog-container')?.contains(document.activeElement)).toBe(true);
    expect(warn).not.toHaveBeenCalled();
    expect(TestBed.inject(MatDialog).openDialogs).toHaveLength(1);
    warn.mockRestore();
  });
});
