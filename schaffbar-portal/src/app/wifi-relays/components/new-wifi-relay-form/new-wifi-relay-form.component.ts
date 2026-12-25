import { Component, inject, Signal, signal } from '@angular/core';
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
import { CreateWifiRelayCommand } from '../../wifi-relay.model';
import { validateIpAddress, validateUniqueWifiRelayIpAddress } from '../../wifi-relay.validators';
import { WifiRelayCommandsComponent } from '../wifi-relay-commands/wifi-relay-commands.component';

// all relays – for the unique IP address check (WR-3)
export interface ExistingWifiRelayViewModel {
  id: string;
  ipAddress: string;
}

export interface NewWifiRelayDialogData {
  // a signal, so the IP address check follows the relay list while the dialog is open
  existingWifiRelays: Signal<ExistingWifiRelayViewModel[]>;
}

interface NewWifiRelayFormModel {
  type: WifiRelayType;
  ipAddress: string;
  socketName: string;
}

@Component({
  selector: 'schbar-new-wifi-relay-form',
  templateUrl: './new-wifi-relay-form.component.html',
  styleUrl: './new-wifi-relay-form.component.scss',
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
export class NewWifiRelayFormComponent {
  private readonly data: NewWifiRelayDialogData = inject(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<NewWifiRelayFormComponent, CreateWifiRelayCommand>);

  protected readonly wifiRelayTypes = Object.values(WifiRelayType);

  // the workshop runs Shelly 1 Gen3 relays
  private readonly model = signal<NewWifiRelayFormModel>({
    type: WifiRelayType.Shelly1Gen3,
    ipAddress: '',
    socketName: '',
  });

  protected readonly wifiRelayForm = form(this.model, (schema) => {
    required(schema.ipAddress);
    validateIpAddress(schema.ipAddress);
    validateUniqueWifiRelayIpAddress(schema.ipAddress, null, this.data.existingWifiRelays);
  });

  // --------------------------------------------------------------------------
  // actions

  protected saveWifiRelay(): void {
    submit(this.wifiRelayForm, async () => {
      const { type, ipAddress, socketName } = this.model();
      const command: CreateWifiRelayCommand = {
        type,
        ipAddress,
        socketName: socketName || undefined,
      };
      this.dialogRef.close(command);
    });
  }
}
