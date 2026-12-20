import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom, Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { environment } from '../../../../environments/environment';
import { CheckOutDialogContainerComponent } from './check-out-dialog-container.component';
import { CheckOutDialogState } from './check-out-dialog-modal.component';
import { CheckOutDialogService } from './check-out-dialog.service';

describe('CheckOutDialogService', () => {
  let service: CheckOutDialogService;
  let httpMock: HttpTestingController;
  let state: WritableSignal<CheckOutDialogState>;
  let checkOutConfirmed: Mock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
      ],
    });
    service = TestBed.inject(CheckOutDialogService);
    httpMock = TestBed.inject(HttpTestingController);
    state = signal<CheckOutDialogState>('confirm');
    checkOutConfirmed = vi.fn();
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    httpMock.verify();
  });

  function openDialog(): { result: Promise<boolean>; container: CheckOutDialogContainerComponent } {
    const result$: Observable<boolean> = service.open('user-1', 'Max Mustermann', state, checkOutConfirmed);
    const result = firstValueFrom(result$);
    TestBed.tick();
    httpMock.expectOne(`${environment.apiBaseUrl}/api/v1/workshop-sessions/user-1/open`).flush(null);
    return { result, container: TestBed.inject(MatDialog).openDialogs[0].componentInstance };
  }

  it('should open the container with customer id, name and the state of the request', () => {
    const { container } = openDialog();

    expect(container).toBeInstanceOf(CheckOutDialogContainerComponent);
    expect(container.customerId()).toBe('user-1');
    expect(container.userName()).toBe('Max Mustermann');
    expect(container.state()).toBe('confirm');

    state.set('failed');
    TestBed.tick();
    expect(container.state()).toBe('failed');
  });

  it('should start the check-out on confirm', () => {
    const { container } = openDialog();

    container.confirmed.emit();

    expect(checkOutConfirmed).toHaveBeenCalledOnce();
  });

  it('should emit true when the dialog closes after the check-out', async () => {
    const { result } = openDialog();

    TestBed.inject(MatDialog).openDialogs[0].close(true);

    expect(await result).toBe(true);
  });

  it('should emit false when the dialog is closed otherwise', async () => {
    const { result } = openDialog();

    TestBed.inject(MatDialog).openDialogs[0].close();

    expect(await result).toBe(false);
  });
});
