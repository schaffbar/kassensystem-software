import { Component, computed, effect, inject, input, output } from '@angular/core';

import { MatDialogRef } from '@angular/material/dialog';

import { parseISO } from 'date-fns';

import {
  ToolUsageSummaryApiModel,
  WorkshopSessionApiModel,
} from '../../../shared/api/workshop-sessions/workshop-session.api-model';
import { WorkshopSessionsApiService } from '../../../shared/api/workshop-sessions/workshop-sessions.api-service';
import {
  CheckOutDialogModalComponent,
  CheckOutDialogState,
  CheckOutDialogViewModel,
  CheckOutToolViewModel,
} from './check-out-dialog-modal.component';

@Component({
  selector: 'schbar-check-out-dialog-container',
  templateUrl: './check-out-dialog-container.component.html',
  imports: [CheckOutDialogModalComponent],
})
export class CheckOutDialogContainerComponent {
  private readonly dialogRef = inject(MatDialogRef<CheckOutDialogContainerComponent, boolean>);

  readonly customerId = input.required<string>();
  // plain text: shown in the title, the dialog loads only the session
  readonly userName = input.required<string>();
  // follows the request of the page while the dialog is open
  readonly state = input<CheckOutDialogState>('confirm');

  // starts the check-out – again after a failure; the dialog stays open until it has succeeded
  readonly confirmed = output<void>();

  // loaded on every open: the tools that the check-out switches off must be current – the page does not poll
  private readonly sessionResource = inject(WorkshopSessionsApiService).openWorkshopSessionResource(this.customerId);

  protected readonly isLoading = computed(() => this.sessionResource.isLoading());
  protected readonly hasLoadError = computed(() => !!this.sessionResource.error());
  protected readonly viewModel = computed(() => {
    const session = this.sessionResource.hasValue() ? this.sessionResource.value() : null;
    return session ? toCheckOutDialogViewModel(session) : null;
  });
  // without a running visit the person has already checked out since the page was loaded – most likely at the
  // gate; the same fact as the 409 of the request, learned earlier
  protected readonly modalState = computed<CheckOutDialogState>(() =>
    this.sessionResource.hasValue() && !this.viewModel() ? 'alreadyOut' : this.state(),
  );

  constructor() {
    effect(() => {
      if (this.state() === 'checkedOut') this.dialogRef.close(true);
    });
  }

  // --------------------------------------------------------------------------
  // actions

  protected confirmCheckOut(): void {
    this.confirmed.emit();
  }

  protected closeCancelled(): void {
    this.dialogRef.close(false);
  }
}

// ----------------------------------------------------------------------------
// mappers

function toCheckOutDialogViewModel(session: WorkshopSessionApiModel): CheckOutDialogViewModel | null {
  const runningVisit = session.workshopUsages.find((usage) => usage.exitTime === null);
  if (!runningVisit) return null;
  return {
    entryTime: parseISO(runningVisit.entryTime),
    runningTools: session.toolUsageSummaries.filter((summary) => summary.running).flatMap(toCheckOutToolViewModels),
  };
}

function toCheckOutToolViewModels(summary: ToolUsageSummaryApiModel): CheckOutToolViewModel[] {
  const runningUsage = summary.usages.find((usage) => usage.endTime === null);
  return runningUsage
    ? [{ toolId: summary.toolId, name: summary.toolName, startTime: parseISO(runningUsage.startTime) }]
    : [];
}
