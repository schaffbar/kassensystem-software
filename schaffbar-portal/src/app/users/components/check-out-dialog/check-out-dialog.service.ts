import { inject, inputBinding, outputBinding, Service, Signal } from '@angular/core';

import { MatDialog } from '@angular/material/dialog';

import { map, Observable } from 'rxjs';

import { DIALOG_WIDTH } from '../../../shared/dialogs/dialog-constants';
import { CheckOutDialogContainerComponent } from './check-out-dialog-container.component';
import { CheckOutDialogState } from './check-out-dialog-modal.component';

@Service()
export class CheckOutDialogService {
  private readonly dialog = inject(MatDialog);

  // the dialog stays open while the check-out runs: `state` follows the request of the caller, `checkOutConfirmed`
  // starts it (again after a failure); true when it closed because the person is checked out
  open(
    customerId: string,
    userName: string,
    state: Signal<CheckOutDialogState>,
    checkOutConfirmed: () => void,
  ): Observable<boolean> {
    return this.dialog
      .open<CheckOutDialogContainerComponent, void, boolean>(CheckOutDialogContainerComponent, {
        bindings: [
          inputBinding('customerId', () => customerId),
          inputBinding('userName', () => userName),
          inputBinding('state', state),
          outputBinding('confirmed', checkOutConfirmed),
        ],
        minWidth: DIALOG_WIDTH.medium,
        disableClose: true,
      })
      .afterClosed()
      .pipe(map((checkedOut) => checkedOut === true));
  }
}
