import { afterRenderEffect, Component, computed, ElementRef, input, output, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TranslatePipe } from '@ngx-translate/core';
import { interval, map } from 'rxjs';

import { TimeWithDayPipe } from '../../../shared/pipes/time-with-day.pipe';

// the time of the check-in is always now (WU-8) – the dialog keeps it current while it is open
const NOW_REFRESH_MS = 10_000;

export interface CheckInDialogViewModel {
  // plain text: first and last name
  userName: string;
  // start of the open session the visit joins – null: the check-in starts a new session (WU-4)
  openSessionStart: Date | null;
}

// checkedIn: the request has succeeded, the dialog is about to close
export type CheckInDialogState = 'confirm' | 'saving' | 'checkedIn' | 'alreadyIn' | 'failed';

@Component({
  selector: 'schbar-check-in-dialog-modal',
  templateUrl: './check-in-dialog-modal.component.html',
  styleUrl: './check-in-dialog-modal.component.scss',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe, TimeWithDayPipe],
})
export class CheckInDialogModalComponent {
  readonly viewModel = input.required<CheckInDialogViewModel>();
  // follows the request of the page while the dialog is open
  readonly state = input<CheckInDialogState>('confirm');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly cancelButton = viewChild.required('cancelButton', { read: ElementRef<HTMLButtonElement> });
  private readonly confirmButton = viewChild('confirmButton', { read: ElementRef<HTMLButtonElement> });

  // the interval ends with the dialog
  protected readonly now = toSignal(interval(NOW_REFRESH_MS).pipe(map(() => new Date())), {
    initialValue: new Date(),
  });

  protected readonly isSaving = computed(() => this.state() === 'saving' || this.state() === 'checkedIn');
  protected readonly confirmLabel = computed(() => {
    if (this.isSaving()) return 'users.dialogs.checkIn.saving';
    return this.state() === 'failed' ? 'users.dialogs.checkIn.retry' : 'users.dialogs.checkIn.confirm';
  });

  constructor() {
    // the clicked button is disabled while saving, so the focus falls to the page – it goes to the button of the
    // outcome: "Schließen" when nothing was changed, "Erneut versuchen" after a failure
    afterRenderEffect(() => {
      const state = this.state();
      untracked(() => {
        if (state === 'alreadyIn') this.cancelButton().nativeElement.focus();
        if (state === 'failed') this.confirmButton()?.nativeElement.focus();
      });
    });
  }
}
