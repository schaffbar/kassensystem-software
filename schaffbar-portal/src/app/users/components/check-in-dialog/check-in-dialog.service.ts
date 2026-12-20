import { effect, inject, Injector, inputBinding, outputBinding, Service, Signal } from '@angular/core';

import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { DIALOG_WIDTH } from '../../../shared/dialogs/dialog-constants';
import {
  CheckInDialogModalComponent,
  CheckInDialogState,
  CheckInDialogViewModel,
} from './check-in-dialog-modal.component';

@Service()
export class CheckInDialogService {
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  // the dialog stays open while the check-in runs: `state` follows the request of the caller, `checkInConfirmed`
  // starts it (again after a failure); the dialog closes by itself once the person is checked in
  open(viewModel: CheckInDialogViewModel, state: Signal<CheckInDialogState>, checkInConfirmed: () => void): void {
    const dialogRef: MatDialogRef<CheckInDialogModalComponent, void> = this.dialog.open<
      CheckInDialogModalComponent,
      void,
      void
    >(CheckInDialogModalComponent, {
      bindings: [
        inputBinding('viewModel', () => viewModel),
        inputBinding('state', state),
        outputBinding('confirmed', checkInConfirmed),
        outputBinding('cancelled', () => dialogRef.close()),
      ],
      minWidth: DIALOG_WIDTH.medium,
      disableClose: true,
    });

    const closeWhenCheckedIn = effect(
      () => {
        if (state() === 'checkedIn') dialogRef.close();
      },
      { injector: this.injector, manualCleanup: true },
    );
    dialogRef.afterClosed().subscribe(() => closeWhenCheckedIn.destroy());
  }
}
