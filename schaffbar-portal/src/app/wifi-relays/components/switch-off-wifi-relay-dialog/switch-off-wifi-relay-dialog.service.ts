import { effect, inject, Injector, inputBinding, outputBinding, Service, Signal } from '@angular/core';

import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { Observable } from 'rxjs';

import { DIALOG_WIDTH } from '../../../shared/dialogs/dialog-constants';
import {
  SwitchOffWifiRelayDialogModalComponent,
  SwitchOffWifiRelayDialogState,
  SwitchOffWifiRelayDialogViewModel,
} from './switch-off-wifi-relay-dialog-modal.component';

@Service()
export class SwitchOffWifiRelayDialogService {
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  // the dialog stays open while the relay is switched off: `state` follows the request of the caller,
  // `switchOffConfirmed` starts it (again after a failure); the dialog closes by itself once the relay is off.
  // Emits when the dialog has closed – by its button or after switching off
  open(
    viewModel: SwitchOffWifiRelayDialogViewModel,
    state: Signal<SwitchOffWifiRelayDialogState>,
    switchOffConfirmed: () => void,
  ): Observable<void> {
    const dialogRef: MatDialogRef<SwitchOffWifiRelayDialogModalComponent, void> = this.dialog.open<
      SwitchOffWifiRelayDialogModalComponent,
      void,
      void
    >(SwitchOffWifiRelayDialogModalComponent, {
      bindings: [
        inputBinding('viewModel', () => viewModel),
        inputBinding('state', state),
        outputBinding('confirmed', switchOffConfirmed),
        outputBinding('cancelled', () => dialogRef.close()),
      ],
      role: 'alertdialog',
      minWidth: DIALOG_WIDTH.medium,
      disableClose: true,
    });

    const closeWhenSwitchedOff = effect(
      () => {
        if (state() === 'switchedOff') dialogRef.close();
      },
      { injector: this.injector, manualCleanup: true },
    );
    const closed = dialogRef.afterClosed();
    closed.subscribe(() => closeWhenSwitchedOff.destroy());
    return closed;
  }
}
