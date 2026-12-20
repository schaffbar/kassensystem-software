import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { MatDialogRef } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { environment } from '../../../../environments/environment';
import {
  toolUsageSummaryFixture,
  workshopSessionFixture,
  workshopUsageFixture,
} from '../../../shared/api/workshop-sessions/workshop-session.api-fixtures';
import { WorkshopSessionApiModel } from '../../../shared/api/workshop-sessions/workshop-session.api-model';
import { CheckOutDialogContainerComponent } from './check-out-dialog-container.component';
import { CheckOutDialogModalComponent } from './check-out-dialog-modal.component';

describe('CheckOutDialogContainerComponent', () => {
  const sessionUrl = `${environment.apiBaseUrl}/api/v1/workshop-sessions/user-1/open`;
  // a first visit 10:00–11:00, the running one since 12:00; the lathe runs since 12:30, the band saw has stopped
  const runningSession = workshopSessionFixture({
    workshopUsages: [
      workshopUsageFixture(),
      workshopUsageFixture({
        id: 'usage-2',
        entryTime: '2026-10-31T12:00:00Z',
        exitTime: null,
        exitSource: null,
        durationInMinutes: null,
        unitsUsed: null,
      }),
    ],
    toolUsageSummaries: [
      toolUsageSummaryFixture(),
      toolUsageSummaryFixture({
        toolId: 'tool-2',
        toolName: 'Drechselbank',
        running: true,
        usages: [
          {
            id: 'tool-usage-2',
            startTime: '2026-10-31T12:30:00Z',
            endTime: null,
            durationInMinutes: null,
            unitsUsed: null,
          },
        ],
      }),
    ],
  });

  let fixture: ComponentFixture<CheckOutDialogContainerComponent>;
  let httpMock: HttpTestingController;
  let dialogRef: { close: Mock };

  beforeEach(async () => {
    dialogRef = { close: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CheckOutDialogContainerComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CheckOutDialogContainerComponent);
    fixture.componentRef.setInput('customerId', 'user-1');
    fixture.componentRef.setInput('userName', 'Max Mustermann');
    // whenStable() would wait for the pending request forever
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  function modal(): CheckOutDialogModalComponent {
    return fixture.debugElement.query(By.directive(CheckOutDialogModalComponent)).componentInstance;
  }

  async function respond(session: WorkshopSessionApiModel | null): Promise<void> {
    httpMock.expectOne(sessionUrl).flush(session);
    await fixture.whenStable();
  }

  it('should load the session of the customer and pass the loading state on', async () => {
    expect(modal().isLoading()).toBe(true);
    expect(modal().state()).toBe('confirm');

    await respond(runningSession);

    expect(modal().isLoading()).toBe(false);
    expect(modal().userName()).toBe('Max Mustermann');
  });

  it('should pass the running visit and only the running tools on', async () => {
    await respond(runningSession);

    expect(modal().viewModel()).toEqual({
      entryTime: new Date('2026-10-31T12:00:00Z'),
      runningTools: [{ toolId: 'tool-2', name: 'Drechselbank', startTime: new Date('2026-10-31T12:30:00Z') }],
    });
    expect(modal().state()).toBe('confirm');
  });

  it('should open in "already out" when the visit has ended since the page was loaded', async () => {
    await respond(workshopSessionFixture());

    expect(modal().viewModel()).toBeNull();
    expect(modal().state()).toBe('alreadyOut');
  });

  it('should open in "already out" when there is no open session any more', async () => {
    await respond(null);

    expect(modal().state()).toBe('alreadyOut');
  });

  it('should pass a load error on', async () => {
    httpMock.expectOne(sessionUrl).flush('boom', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(modal().hasLoadError()).toBe(true);
    expect(modal().state()).toBe('confirm');
  });

  it('should pass the state of the request on and close with true once the person is checked out', async () => {
    await respond(runningSession);

    fixture.componentRef.setInput('state', 'saving');
    await fixture.whenStable();
    expect(modal().state()).toBe('saving');
    expect(dialogRef.close).not.toHaveBeenCalled();

    fixture.componentRef.setInput('state', 'checkedOut');
    await fixture.whenStable();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('should start the check-out on confirm without closing and close with false on cancel', async () => {
    await respond(runningSession);
    const confirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(confirmed);

    modal().confirmed.emit();
    expect(confirmed).toHaveBeenCalledOnce();
    expect(dialogRef.close).not.toHaveBeenCalled();

    modal().cancelled.emit();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(false);
  });
});
