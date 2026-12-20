import { afterRenderEffect, Component, computed, ElementRef, input, output, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TranslatePipe } from '@ngx-translate/core';
import { differenceInMinutes } from 'date-fns';
import { interval, map } from 'rxjs';

import { OrDashPipe } from '../../../shared/pipes/or-dash.pipe';
import { TimeWithDayPipe } from '../../../shared/pipes/time-with-day.pipe';

// the time of the check-out is always now (WU-8) – the dialog keeps it and the duration current while it is open
const NOW_REFRESH_MS = 10_000;
const MINUTES_PER_DAY = 24 * 60;

export interface CheckOutDialogViewModel {
  // entry of the running visit – not the start of the session
  entryTime: Date;
  // they end with the check-out (WU-5)
  runningTools: CheckOutToolViewModel[];
}

export interface CheckOutToolViewModel {
  toolId: string;
  // null if the tool has been deleted
  name: string | null;
  startTime: Date;
}

// checkedOut: the request has succeeded, the dialog is about to close
export type CheckOutDialogState = 'confirm' | 'saving' | 'checkedOut' | 'alreadyOut' | 'failed';

@Component({
  selector: 'schbar-check-out-dialog-modal',
  templateUrl: './check-out-dialog-modal.component.html',
  styleUrl: './check-out-dialog-modal.component.scss',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    OrDashPipe,
    TimeWithDayPipe,
  ],
})
export class CheckOutDialogModalComponent {
  // plain text: first and last name
  readonly userName = input.required<string>();
  readonly isLoading = input(false);
  readonly hasLoadError = input(false);
  // null: there is no running visit (any more)
  readonly viewModel = input.required<CheckOutDialogViewModel | null>();
  // follows the request of the page while the dialog is open
  readonly state = input<CheckOutDialogState>('confirm');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly cancelButton = viewChild.required('cancelButton', { read: ElementRef<HTMLButtonElement> });
  private readonly confirmButton = viewChild('confirmButton', { read: ElementRef<HTMLButtonElement> });

  // the interval ends with the dialog
  protected readonly now = toSignal(interval(NOW_REFRESH_MS).pipe(map(() => new Date())), {
    initialValue: new Date(),
  });

  protected readonly duration = computed(() => {
    const viewModel = this.viewModel();
    return viewModel ? toDuration(viewModel.entryTime, this.now()) : null;
  });
  protected readonly isSaving = computed(() => this.state() === 'saving' || this.state() === 'checkedOut');
  protected readonly canConfirm = computed(
    () => !this.isLoading() && !this.hasLoadError() && !!this.viewModel() && !this.isSaving(),
  );
  protected readonly confirmLabel = computed(() => {
    if (this.isSaving()) return 'users.dialogs.checkOut.saving';
    return this.state() === 'failed' ? 'users.dialogs.checkOut.retry' : 'users.dialogs.checkOut.confirm';
  });

  constructor() {
    // the clicked button is disabled while saving, so the focus falls to the page – it goes to the button of the
    // outcome: "Schließen" when nothing was changed, "Erneut versuchen" after a failure
    afterRenderEffect(() => {
      const state = this.state();
      untracked(() => {
        if (state === 'alreadyOut') this.cancelButton().nativeElement.focus();
        if (state === 'failed') this.confirmButton()?.nativeElement.focus();
      });
    });
  }
}

// ----------------------------------------------------------------------------
// helper

// a clock difference, not the billed units – those come only from the backend (WU-7); from 24 h in days and hours, so
// a forgotten check-out reads as days, not as hundreds of hours
function toDuration(entryTime: Date, now: Date): { key: string; days: number; hours: number; minutes: number } {
  const totalMinutes = Math.max(0, differenceInMinutes(now, entryTime));
  const days = Math.floor(totalMinutes / MINUTES_PER_DAY);
  const hours = Math.floor((totalMinutes % MINUTES_PER_DAY) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) {
    const key = days === 1 ? 'users.dialogs.checkOut.durationDays.one' : 'users.dialogs.checkOut.durationDays.other';
    return { key, days, hours, minutes };
  }
  const key = hours > 0 ? 'users.dialogs.checkOut.durationHours' : 'users.dialogs.checkOut.durationMinutes';
  return { key, days, hours, minutes };
}
