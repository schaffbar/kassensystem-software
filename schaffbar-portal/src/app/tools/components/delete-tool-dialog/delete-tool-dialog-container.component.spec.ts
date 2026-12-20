import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { MatDialogRef } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { environment } from '../../../../environments/environment';
import { ToolCertificationApiModel } from '../../../shared/api/tool-certifications/tool-certification.api-model';
import { ToolCertificationStatus } from '../../../shared/models/tool-certification-status';
import { DeleteToolDialogContainerComponent } from './delete-tool-dialog-container.component';
import { DeleteToolDialogModalComponent, DeleteToolDialogViewModel } from './delete-tool-dialog-modal.component';

describe('DeleteToolDialogContainerComponent', () => {
  const certificationsUrl = `${environment.apiBaseUrl}/api/v1/tool-certifications`;
  const viewModel: DeleteToolDialogViewModel = {
    toolName: 'Bandsäge',
    hasRfidReader: false,
    hasWlanRelais: false,
    usedBy: null,
  };

  const certification = (customerId: string, status: ToolCertificationStatus): ToolCertificationApiModel => ({
    id: `certification-${customerId}`,
    customerId,
    toolId: 'tool-1',
    status,
    certifiedAt: '2026-11-01T10:00:00Z',
    certifiedBy: 'user-instructor',
  });

  let fixture: ComponentFixture<DeleteToolDialogContainerComponent>;
  let httpMock: HttpTestingController;
  let dialogRef: { close: Mock };

  beforeEach(async () => {
    dialogRef = { close: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [DeleteToolDialogContainerComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DeleteToolDialogContainerComponent);
    fixture.componentRef.setInput('toolId', 'tool-1');
  });

  afterEach(() => httpMock.verify());

  function modal(): DeleteToolDialogModalComponent {
    return fixture.debugElement.query(By.directive(DeleteToolDialogModalComponent)).componentInstance;
  }

  // whenStable() would wait for the pending request forever
  function open(shownViewModel: DeleteToolDialogViewModel): void {
    fixture.componentRef.setInput('viewModel', shownViewModel);
    fixture.detectChanges();
  }

  async function respond(certifications: ToolCertificationApiModel[]): Promise<void> {
    httpMock
      .expectOne((req) => req.url === certificationsUrl && req.params.get('toolId') === 'tool-1')
      .flush(certifications);
    await fixture.whenStable();
  }

  it('should load the certifications of the tool and pass the loading state on', async () => {
    open(viewModel);

    expect(modal().isLoading()).toBe(true);
    expect(modal().certificationsCount()).toBeNull();

    await respond([]);

    expect(modal().isLoading()).toBe(false);
    expect(modal().viewModel()).toEqual(viewModel);
  });

  it('should count every certification, whatever its status', async () => {
    open(viewModel);

    await respond([
      certification('user-1', ToolCertificationStatus.Active),
      certification('user-2', ToolCertificationStatus.Paused),
      certification('user-3', ToolCertificationStatus.Revoked),
    ]);

    expect(modal().certificationsCount()).toBe(3);
  });

  it('should pass a load error on', async () => {
    open(viewModel);

    httpMock
      .expectOne((req) => req.url === certificationsUrl)
      .flush('boom', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(modal().hasLoadError()).toBe(true);
    expect(modal().certificationsCount()).toBeNull();
  });

  it('should load nothing for a running tool', async () => {
    open({ ...viewModel, usedBy: 'Anna Becker' });
    await fixture.whenStable();

    httpMock.expectNone((req) => req.url === certificationsUrl);
    expect(modal().isLoading()).toBe(false);
  });

  it('should close with true on confirm', async () => {
    open(viewModel);
    await respond([]);

    modal().confirmed.emit();

    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('should close with false on cancel', async () => {
    open(viewModel);
    await respond([]);

    modal().cancelled.emit();

    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(false);
  });
});
