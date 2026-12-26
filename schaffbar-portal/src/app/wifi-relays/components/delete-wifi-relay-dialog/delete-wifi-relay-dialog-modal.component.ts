import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TranslatePipe } from '@ngx-translate/core';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { WifiRelayTypeKeyPipe } from '../../wifi-relay-type-key.pipe';

export interface DeleteWifiRelayDialogViewModel {
  type: WifiRelayType;
  ipAddress: string;
}

// deleting: a request runs (with or without switching off first); deleted: it has succeeded, the dialog is about to
// close; notSwitchedOff: the relay did not confirm, nothing was deleted (WR-8); failed: any other failure
export type DeleteWifiRelayDialogState = 'confirm' | 'deleting' | 'deleted' | 'notSwitchedOff' | 'failed';

// force: „Trotzdem löschen“ – deleted without switching the relay off first
export interface DeleteWifiRelayDialogChoice {
  force: boolean;
}

@Component({
  selector: 'schbar-delete-wifi-relay-dialog-modal',
  templateUrl: './delete-wifi-relay-dialog-modal.component.html',
  styleUrl: './delete-wifi-relay-dialog-modal.component.scss',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    WifiRelayTypeKeyPipe,
  ],
})
export class DeleteWifiRelayDialogModalComponent {
  readonly viewModel = input.required<DeleteWifiRelayDialogViewModel>();
  // follows the request of the page while the dialog is open
  readonly state = input<DeleteWifiRelayDialogState>('confirm');

  // every click of „Ausschalten & löschen“, „Erneut versuchen“ or „Trotzdem löschen“
  readonly confirmed = output<DeleteWifiRelayDialogChoice>();
  readonly cancelled = output<void>();

  private readonly content = viewChild.required('content', { read: ElementRef<HTMLElement> });
  private readonly cancelButton = viewChild.required('cancelButton', { read: ElementRef<HTMLButtonElement> });

  // the choice of the last click – "Erneut versuchen" after a failure repeats it
  private readonly lastForce = signal(false);

  protected readonly isDeleting = computed(() => this.state() === 'deleting' || this.state() === 'deleted');
  // only the delete without force asks the relay – „Trotzdem löschen“ waits without „Wird ausgeschaltet …“
  protected readonly isSwitchingOff = computed(() => this.isDeleting() && !this.lastForce());
  protected readonly isForceDeleting = computed(() => this.isDeleting() && this.lastForce());
  // offered once the relay did not answer, and kept in place (disabled) while the next request runs
  protected readonly offersForce = linkedSignal<DeleteWifiRelayDialogState, boolean>({
    source: this.state,
    computation: (state, previous) =>
      state === 'notSwitchedOff' || ((state === 'deleting' || state === 'deleted') && previous?.value === true),
  });
  protected readonly hasFailed = computed(() => this.state() === 'notSwitchedOff' || this.state() === 'failed');
  protected readonly confirmLabel = computed(() => {
    if (this.isSwitchingOff()) return 'wifiRelays.dialogs.deleteWifiRelay.switchingOff';
    // „Trotzdem löschen“ is offered only after a failure – the button keeps „Erneut versuchen“ while it runs
    return this.hasFailed() || this.isForceDeleting()
      ? 'wifiRelays.dialogs.deleteWifiRelay.retry'
      : 'wifiRelays.dialogs.deleteWifiRelay.confirm';
  });

  constructor() {
    // every button is disabled while deleting: the focus stays in the dialog instead of falling to the page, where
    // the dialog's focus trap would look for the disabled "Abbrechen" (decided 2026-12-26) – after a failure it goes
    // back to "Abbrechen", as at the start: an accidental Enter must not delete
    afterRenderEffect(() => {
      const isDeleting = this.isDeleting();
      const hasFailed = this.hasFailed();
      untracked(() => {
        if (isDeleting) this.content().nativeElement.focus();
        if (hasFailed) this.cancelButton().nativeElement.focus();
      });
    });
  }

  // --------------------------------------------------------------------------
  // actions

  // „Erneut versuchen“ after the relay did not answer deletes without force again; after any other failure it
  // repeats the last request
  protected deleteWifiRelay(): void {
    const force = this.state() === 'failed' && this.lastForce();
    this.emitChoice(force);
  }

  protected forceDeleteWifiRelay(): void {
    this.emitChoice(true);
  }

  // --------------------------------------------------------------------------
  // helper

  private emitChoice(force: boolean): void {
    this.lastForce.set(force);
    const choice: DeleteWifiRelayDialogChoice = { force };
    this.confirmed.emit(choice);
  }
}
