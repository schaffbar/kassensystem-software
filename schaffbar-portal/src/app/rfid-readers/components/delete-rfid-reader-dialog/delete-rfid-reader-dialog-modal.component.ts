import { Component, computed, input, output } from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

import { TranslatePipe } from '@ngx-translate/core';

import { RfidReaderType } from '../../../shared/models/rfid-reader-type';
import { RfidReaderTypeKeyPipe } from '../../rfid-reader-type-key.pipe';

export interface DeleteRfidReaderDialogViewModel {
  // plain text; null for a reader without a name – it is known by its MAC address
  name: string | null;
  type: RfidReaderType | null;
  macAddress: string;
  // R-5: the tool the switch box is assigned to – the dialog explains why deleting is not possible and offers the
  // tool instead; null when no tool is assigned
  assignedToolName: string | null;
}

@Component({
  selector: 'schbar-delete-rfid-reader-dialog-modal',
  templateUrl: './delete-rfid-reader-dialog-modal.component.html',
  styleUrl: './delete-rfid-reader-dialog-modal.component.scss',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, TranslatePipe, RfidReaderTypeKeyPipe],
})
export class DeleteRfidReaderDialogModalComponent {
  readonly viewModel = input.required<DeleteRfidReaderDialogViewModel>();

  // delete – or, with an assigned tool, go to it
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly titleKey = computed(() =>
    this.viewModel().assignedToolName
      ? 'rfidReaders.dialogs.deleteRfidReader.blocked.title'
      : 'rfidReaders.dialogs.deleteRfidReader.title',
  );
}
