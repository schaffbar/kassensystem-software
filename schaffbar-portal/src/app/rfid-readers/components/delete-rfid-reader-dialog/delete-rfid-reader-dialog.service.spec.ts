import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RfidReaderType } from '../../../shared/models/rfid-reader-type';
import {
  DeleteRfidReaderDialogModalComponent,
  DeleteRfidReaderDialogViewModel,
} from './delete-rfid-reader-dialog-modal.component';
import { DeleteRfidReaderDialogService } from './delete-rfid-reader-dialog.service';

describe('DeleteRfidReaderDialogService', () => {
  const viewModel: DeleteRfidReaderDialogViewModel = {
    name: 'Theke',
    type: RfidReaderType.RfidTagAssigner,
    macAddress: 'AA:BB:CC:DD:EE:FF',
    assignedToolName: null,
  };

  let service: DeleteRfidReaderDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    });
    service = TestBed.inject(DeleteRfidReaderDialogService);
  });

  afterEach(() => TestBed.inject(MatDialog).closeAll());

  function open(): Promise<boolean> {
    const result = firstValueFrom(service.open(viewModel));
    TestBed.tick();
    return result;
  }

  function modalButtons(): HTMLButtonElement[] {
    return Array.from(document.querySelectorAll('schbar-delete-rfid-reader-dialog-modal button'));
  }

  it('should open the modal with the view model as an alert dialog', () => {
    void open();

    const [dialogRef] = TestBed.inject(MatDialog).openDialogs;
    expect(dialogRef.componentInstance).toBeInstanceOf(DeleteRfidReaderDialogModalComponent);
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
