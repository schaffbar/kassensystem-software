import { inject, inputBinding, Service } from '@angular/core';

import { MatDialog } from '@angular/material/dialog';

import { map, Observable } from 'rxjs';

import { DIALOG_WIDTH } from '../../../shared/dialogs/dialog-constants';
import { DeleteToolDialogContainerComponent } from './delete-tool-dialog-container.component';
import { DeleteToolDialogViewModel } from './delete-tool-dialog-modal.component';

@Service()
export class DeleteToolDialogService {
  private readonly dialog = inject(MatDialog);

  // true: delete – or, while the tool runs, go to the session of the person using it
  open(toolId: string, viewModel: DeleteToolDialogViewModel): Observable<boolean> {
    return this.dialog
      .open<DeleteToolDialogContainerComponent, void, boolean>(DeleteToolDialogContainerComponent, {
        bindings: [inputBinding('toolId', () => toolId), inputBinding('viewModel', () => viewModel)],
        role: 'alertdialog',
        minWidth: DIALOG_WIDTH.medium,
        disableClose: true,
      })
      .afterClosed()
      .pipe(map((confirmed) => confirmed === true));
  }
}
