import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../environments/environment';
import { DeleteToolDialogContainerComponent } from './delete-tool-dialog-container.component';
import { DeleteToolDialogViewModel } from './delete-tool-dialog-modal.component';
import { DeleteToolDialogService } from './delete-tool-dialog.service';

describe('DeleteToolDialogService', () => {
  const viewModel: DeleteToolDialogViewModel = {
    toolName: 'Bandsäge',
    hasRfidReader: true,
    hasWlanRelais: false,
    usedBy: null,
  };

  let service: DeleteToolDialogService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
      ],
    });
    service = TestBed.inject(DeleteToolDialogService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    httpMock.verify();
  });

  function open(): Promise<boolean> {
    const result = firstValueFrom(service.open('tool-1', viewModel));
    TestBed.tick();
    httpMock
      .expectOne(
        (req) =>
          req.url === `${environment.apiBaseUrl}/api/v1/tool-certifications` && req.params.get('toolId') === 'tool-1',
      )
      .flush([]);
    return result;
  }

  it('should open the container with the tool id and the view model as an alert dialog', () => {
    void open();

    const [dialogRef] = TestBed.inject(MatDialog).openDialogs;
    expect(dialogRef.componentInstance).toBeInstanceOf(DeleteToolDialogContainerComponent);
    expect(dialogRef.componentInstance.toolId()).toBe('tool-1');
    expect(dialogRef.componentInstance.viewModel()).toEqual(viewModel);
    expect(dialogRef.disableClose).toBe(true);
    expect(document.querySelector('mat-dialog-container')?.getAttribute('role')).toBe('alertdialog');
  });

  it('should emit true when the dialog is confirmed', async () => {
    const result = open();

    TestBed.inject(MatDialog).openDialogs[0].close(true);

    expect(await result).toBe(true);
  });

  it('should emit false when the dialog is closed otherwise', async () => {
    const result = open();

    TestBed.inject(MatDialog).openDialogs[0].close();

    expect(await result).toBe(false);
  });
});
