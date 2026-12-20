import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DeleteUserDialogModalComponent, DeleteUserDialogViewModel } from './delete-user-dialog-modal.component';
import { DeleteUserDialogService } from './delete-user-dialog.service';

describe('DeleteUserDialogService', () => {
  const viewModel: DeleteUserDialogViewModel = { userName: 'Tim Schröder', hasRfidTag: false, hasOpenSession: true };

  let service: DeleteUserDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    });
    service = TestBed.inject(DeleteUserDialogService);
  });

  afterEach(() => TestBed.inject(MatDialog).closeAll());

  function open(): Promise<boolean> {
    const result = firstValueFrom(service.open(viewModel));
    TestBed.tick();
    return result;
  }

  function modalButtons(): HTMLButtonElement[] {
    return Array.from(document.querySelectorAll('schbar-delete-user-dialog-modal button'));
  }

  it('should open the modal with the view model as an alert dialog', () => {
    void open();

    const [dialogRef] = TestBed.inject(MatDialog).openDialogs;
    expect(dialogRef.componentInstance).toBeInstanceOf(DeleteUserDialogModalComponent);
    expect(dialogRef.componentInstance.viewModel()).toEqual(viewModel);
    expect(dialogRef.disableClose).toBe(true);
    expect(document.querySelector('mat-dialog-container')?.getAttribute('role')).toBe('alertdialog');
  });

  it('should emit true on confirm', async () => {
    const result = open();

    modalButtons()[1].click();

    expect(await result).toBe(true);
  });

  it('should emit false on cancel', async () => {
    const result = open();

    modalButtons()[0].click();

    expect(await result).toBe(false);
  });
});
