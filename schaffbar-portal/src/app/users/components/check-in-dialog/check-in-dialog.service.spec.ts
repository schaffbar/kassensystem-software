import { provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import {
  CheckInDialogModalComponent,
  CheckInDialogState,
  CheckInDialogViewModel,
} from './check-in-dialog-modal.component';
import { CheckInDialogService } from './check-in-dialog.service';

describe('CheckInDialogService', () => {
  const viewModel: CheckInDialogViewModel = { userName: 'Anna Becker', openSessionStart: null };

  let service: CheckInDialogService;
  let state: WritableSignal<CheckInDialogState>;
  let checkInConfirmed: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideTranslateService()] });
    service = TestBed.inject(CheckInDialogService);
    state = signal<CheckInDialogState>('confirm');
    checkInConfirmed = vi.fn();
  });

  afterEach(() => TestBed.inject(MatDialog).closeAll());

  function openDialog(): CheckInDialogModalComponent {
    service.open(viewModel, state, checkInConfirmed);
    TestBed.tick();
    return TestBed.inject(MatDialog).openDialogs[0].componentInstance;
  }

  it('should open the modal with the view model and follow the state of the request', () => {
    const modal = openDialog();
    expect(modal).toBeInstanceOf(CheckInDialogModalComponent);
    expect(modal.viewModel()).toEqual(viewModel);
    expect(modal.state()).toBe('confirm');

    state.set('failed');
    TestBed.tick();

    expect(modal.state()).toBe('failed');
  });

  it('should start the check-in on confirm and stay open', () => {
    const modal = openDialog();

    modal.confirmed.emit();
    TestBed.tick();

    expect(checkInConfirmed).toHaveBeenCalledOnce();
    expect(TestBed.inject(MatDialog).openDialogs).toHaveLength(1);
  });

  it('should close on cancel without checking in', async () => {
    const modal = openDialog();
    const closed = firstValueFrom(TestBed.inject(MatDialog).openDialogs[0].afterClosed());

    modal.cancelled.emit();
    await closed;

    expect(checkInConfirmed).not.toHaveBeenCalled();
  });

  it('should stay open on "already in" and close by itself once the person is checked in', async () => {
    openDialog();
    const dialogRef = TestBed.inject(MatDialog).openDialogs[0];
    const close = vi.spyOn(dialogRef, 'close');

    state.set('alreadyIn');
    TestBed.tick();
    expect(close).not.toHaveBeenCalled();

    state.set('checkedIn');
    TestBed.tick();
    expect(close).toHaveBeenCalledOnce();
  });
});
