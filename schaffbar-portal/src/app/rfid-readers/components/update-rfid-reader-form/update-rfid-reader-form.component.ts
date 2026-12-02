import { Component, inject, Signal, signal } from '@angular/core';
import { form, FormField, FormRoot, submit } from '@angular/forms/signals';

import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';

import { TranslatePipe } from '@ngx-translate/core';

import { FieldErrorComponent } from '../../../shared/components/field-error/field-error.component';
import { FormDialogHeaderComponent } from '../../../shared/dialogs/form-dialog-header/form-dialog-header.component';
import { RfidReaderType } from '../../../shared/models/rfid-reader-type';
import { RfidReaderTypeKeyPipe } from '../../rfid-reader-type-key.pipe';
import { UpdateRfidReaderCommand } from '../../rfid-reader.model';
import { validateUniqueRfidReaderName } from '../../rfid-reader.validators';

export interface UpdateRfidReaderViewModel {
  id: string;
  name: string | null;
  socketName: string | null;
  macAddress: string;
  type: RfidReaderType | null;
}

// all readers – for the unique name check
export interface ExistingRfidReaderViewModel {
  id: string;
  name: string | null;
}

export interface UpdateRfidReaderDialogData {
  rfidReader: UpdateRfidReaderViewModel;
  existingRfidReaders: Signal<ExistingRfidReaderViewModel[]>;
}

interface UpdateRfidReaderFormModel {
  name: string;
  socketName: string;
}

@Component({
  selector: 'schbar-update-rfid-reader-form',
  templateUrl: './update-rfid-reader-form.component.html',
  styleUrl: './update-rfid-reader-form.component.scss',
  imports: [
    FormField,
    FormRoot,
    FieldErrorComponent,
    FormDialogHeaderComponent,
    MatInputModule,
    MatButtonModule,
    MatDialogModule,
    TranslatePipe,
    RfidReaderTypeKeyPipe,
  ],
  host: { class: 'form-dialog' },
})
export class UpdateRfidReaderFormComponent {
  protected readonly data: UpdateRfidReaderDialogData = inject(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<UpdateRfidReaderFormComponent, UpdateRfidReaderCommand>);

  private readonly model = signal<UpdateRfidReaderFormModel>(toUpdateRfidReaderFormModel(this.data.rfidReader));

  protected readonly rfidReaderForm = form(this.model, (schema) => {
    validateUniqueRfidReaderName(schema.name, this.data.rfidReader.id, this.data.existingRfidReaders);
  });

  // --------------------------------------------------------------------------
  // actions

  protected saveRfidReader(): void {
    submit(this.rfidReaderForm, async () => {
      const { name, socketName } = this.model();
      const command: UpdateRfidReaderCommand = {
        rfidReaderId: this.data.rfidReader.id,
        name: name || undefined,
        socketName: socketName || undefined,
      };
      this.dialogRef.close(command);
    });
  }
}

// ----------------------------------------------------------------------------
// mappers

function toUpdateRfidReaderFormModel(rfidReader: UpdateRfidReaderViewModel): UpdateRfidReaderFormModel {
  return { name: rfidReader.name ?? '', socketName: rfidReader.socketName ?? '' };
}
