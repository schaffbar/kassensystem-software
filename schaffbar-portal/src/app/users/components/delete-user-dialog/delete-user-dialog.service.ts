import { inject, inputBinding, outputBinding, Service } from '@angular/core';

import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { map, Observable } from 'rxjs';

import { DIALOG_WIDTH } from '../../../shared/dialogs/dialog-constants';
import { DeleteUserDialogModalComponent, DeleteUserDialogViewModel } from './delete-user-dialog-modal.component';

@Service()
export class DeleteUserDialogService {
  private readonly dialog = inject(MatDialog);

  // true: delete – or, with an open session, go to it
  open(viewModel: DeleteUserDialogViewModel): Observable<boolean> {
    const dialogRef: MatDialogRef<DeleteUserDialogModalComponent, boolean> = this.dialog.open<
      DeleteUserDialogModalComponent,
      void,
      boolean
    >(DeleteUserDialogModalComponent, {
      bindings: [
        inputBinding('viewModel', () => viewModel),
        outputBinding('confirmed', () => dialogRef.close(true)),
        outputBinding('cancelled', () => dialogRef.close(false)),
      ],
      role: 'alertdialog',
      minWidth: DIALOG_WIDTH.medium,
      disableClose: true,
    });

    return dialogRef.afterClosed().pipe(map((confirmed) => confirmed === true));
  }
}
