import { Component, input, output, signal } from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule } from '@angular/material/dialog';

import { TranslatePipe } from '@ngx-translate/core';

import { DialogIconComponent } from '../../../shared/components/dialog-icon/dialog-icon.component';

export interface DeleteUserDialogViewModel {
  // plain text: first and last name
  userName: string;
  // the assigned tag becomes free again (C-4) – the line is shown only when there is one
  hasRfidTag: boolean;
  // C-5: the dialog explains why deleting is not possible and offers the open session instead
  hasOpenSession: boolean;
}

@Component({
  selector: 'schbar-delete-user-dialog-modal',
  templateUrl: './delete-user-dialog-modal.component.html',
  styleUrl: './delete-user-dialog-modal.component.scss',
  imports: [MatButtonModule, MatCheckboxModule, MatDialogModule, TranslatePipe, DialogIconComponent],
})
export class DeleteUserDialogModalComponent {
  readonly viewModel = input.required<DeleteUserDialogViewModel>();

  // delete – or, with an open session, go to it
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  // deleting cannot be undone – the button is enabled only after the box is ticked
  protected readonly acknowledged = signal(false);

  // --------------------------------------------------------------------------
  // actions

  protected acknowledgeDeletion(acknowledged: boolean): void {
    this.acknowledged.set(acknowledged);
  }
}
