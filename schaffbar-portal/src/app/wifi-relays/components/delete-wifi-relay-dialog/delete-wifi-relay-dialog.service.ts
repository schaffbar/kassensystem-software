import { effect, inject, Injector, inputBinding, outputBinding, Service, Signal } from '@angular/core';

import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { DIALOG_WIDTH } from '../../../shared/dialogs/dialog-constants';
import {
  DeleteWifiRelayDialogChoice,
  DeleteWifiRelayDialogModalComponent,
  DeleteWifiRelayDialogState,
  DeleteWifiRelayDialogViewModel,
} from './delete-wifi-relay-dialog-modal.component';

@Service()
export class DeleteWifiRelayDialogService {
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  // the dialog stays open while the relay is switched off and deleted: `state` follows the request of the caller,
  // `deleteConfirmed` starts it – with force for „Trotzdem löschen“; the dialog closes by itself once it is deleted
  open(
    viewModel: DeleteWifiRelayDialogViewModel,
    state: Signal<DeleteWifiRelayDialogState>,
    deleteConfirmed: (choice: DeleteWifiRelayDialogChoice) => void,
  ): void {
    const dialogRef: MatDialogRef<DeleteWifiRelayDialogModalComponent, void> = this.dialog.open<
      DeleteWifiRelayDialogModalComponent,
      void,
      void
    >(DeleteWifiRelayDialogModalComponent, {
      bindings: [
        inputBinding('viewModel', () => viewModel),
        inputBinding('state', state),
        outputBinding('confirmed', deleteConfirmed),
        outputBinding('cancelled', () => dialogRef.close()),
      ],
      role: 'alertdialog',
      minWidth: DIALOG_WIDTH.medium,
      disableClose: true,
    });

    const closeWhenDeleted = effect(
      () => {
        if (state() === 'deleted') dialogRef.close();
      },
      { injector: this.injector, manualCleanup: true },
    );
    dialogRef.afterClosed().subscribe(() => closeWhenDeleted.destroy());
  }
}
