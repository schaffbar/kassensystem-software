import { inject, inputBinding, outputBinding, Service } from '@angular/core';

import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { map, Observable } from 'rxjs';

import { DIALOG_WIDTH } from '../../../shared/dialogs/dialog-constants';
import {
  DeleteRfidReaderDialogModalComponent,
  DeleteRfidReaderDialogViewModel,
} from './delete-rfid-reader-dialog-modal.component';

@Service()
export class DeleteRfidReaderDialogService {
  private readonly dialog = inject(MatDialog);

  // true: delete – or, with an assigned tool, go to it
  open(viewModel: DeleteRfidReaderDialogViewModel): Observable<boolean> {
    const dialogRef: MatDialogRef<DeleteRfidReaderDialogModalComponent, boolean> = this.dialog.open<
      DeleteRfidReaderDialogModalComponent,
      void,
      boolean
    >(DeleteRfidReaderDialogModalComponent, {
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
