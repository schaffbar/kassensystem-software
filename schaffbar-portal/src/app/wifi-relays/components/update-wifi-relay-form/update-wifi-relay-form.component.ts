import { Component, computed, inject, Signal, signal } from '@angular/core';
import { form, FormField, FormRoot, required, submit } from '@angular/forms/signals';

import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { TranslatePipe } from '@ngx-translate/core';

import { FieldErrorComponent } from '../../../shared/components/field-error/field-error.component';
import { FormDialogHeaderComponent } from '../../../shared/dialogs/form-dialog-header/form-dialog-header.component';
import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { WifiRelayTypeKeyPipe } from '../../wifi-relay-type-key.pipe';
import { UpdateWifiRelayCommand } from '../../wifi-relay.model';
import { validateIpAddress, validateUniqueWifiRelayIpAddress } from '../../wifi-relay.validators';
import { WifiRelayCommandsComponent } from '../wifi-relay-commands/wifi-relay-commands.component';

export interface UpdateWifiRelayViewModel {
  id: string;
  type: WifiRelayType;
  ipAddress: string;
  socketName: string | null;
}

// all relays – for the unique IP address check (WR-3)
export interface ExistingWifiRelayViewModel {
  id: string;
  ipAddress: string;
}

export interface UpdateWifiRelayDialogData {
  wifiRelay: UpdateWifiRelayViewModel;
  // a signal, so the IP address check follows the relay list while the dialog is open
  existingWifiRelays: Signal<ExistingWifiRelayViewModel[]>;
}

interface UpdateWifiRelayFormModel {
  type: WifiRelayType;
  ipAddress: string;
  socketName: string;
}

@Component({
  selector: 'schbar-update-wifi-relay-form',
  templateUrl: './update-wifi-relay-form.component.html',
  styleUrl: './update-wifi-relay-form.component.scss',
  imports: [
    FormField,
    FormRoot,
    FieldErrorComponent,
    FormDialogHeaderComponent,
    MatButtonModule,
    MatDialogModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    WifiRelayTypeKeyPipe,
    WifiRelayCommandsComponent,
  ],
  host: { class: 'form-dialog' },
})
export class UpdateWifiRelayFormComponent {
  protected readonly data: UpdateWifiRelayDialogData = inject(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<UpdateWifiRelayFormComponent, UpdateWifiRelayCommand>);

  protected readonly wifiRelayTypes = Object.values(WifiRelayType);

  private readonly model = signal<UpdateWifiRelayFormModel>(toUpdateWifiRelayFormModel(this.data.wifiRelay));

  protected readonly wifiRelayForm = form(this.model, (schema) => {
    required(schema.ipAddress);
    validateIpAddress(schema.ipAddress);
    validateUniqueWifiRelayIpAddress(schema.ipAddress, this.data.wifiRelay.id, this.data.existingWifiRelays);
  });

  private readonly initialModel = toUpdateWifiRelayFormModel(this.data.wifiRelay);

  // number of fields that differ from the saved relay – nothing to save without a change
  protected readonly changedFieldsCount = computed(() => {
    const model = this.model();
    return FIELDS.filter((field) => model[field] !== this.initialModel[field]).length;
  });

  // --------------------------------------------------------------------------
  // actions

  protected saveWifiRelay(): void {
    if (this.changedFieldsCount() === 0) return;

    submit(this.wifiRelayForm, async () => {
      const { type, ipAddress, socketName } = this.model();
      const command: UpdateWifiRelayCommand = {
        wifiRelayId: this.data.wifiRelay.id,
        type,
        ipAddress,
        socketName: socketName || undefined,
      };
      this.dialogRef.close(command);
    });
  }
}

// ----------------------------------------------------------------------------
// mappers

function toUpdateWifiRelayFormModel(wifiRelay: UpdateWifiRelayViewModel): UpdateWifiRelayFormModel {
  return { type: wifiRelay.type, ipAddress: wifiRelay.ipAddress, socketName: wifiRelay.socketName ?? '' };
}

// ----------------------------------------------------------------------------
// helper

const FIELDS: (keyof UpdateWifiRelayFormModel)[] = ['type', 'ipAddress', 'socketName'];
