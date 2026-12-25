import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';

import { MatButtonModule } from '@angular/material/button';

import { TranslatePipe } from '@ngx-translate/core';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { OrDashPipe } from '../../../shared/pipes/or-dash.pipe';
import { WifiRelayTypeKeyPipe } from '../../wifi-relay-type-key.pipe';
import { WifiRelayCommandsComponent } from '../wifi-relay-commands/wifi-relay-commands.component';

export interface WifiRelaySettingsViewModel {
  type: WifiRelayType;
  ipAddress: string;
  socketName: string | null;
  createdAt: Date;
}

@Component({
  selector: 'schbar-wifi-relay-settings',
  templateUrl: './wifi-relay-settings.component.html',
  styleUrl: './wifi-relay-settings.component.scss',
  imports: [DatePipe, MatButtonModule, TranslatePipe, OrDashPipe, WifiRelayTypeKeyPipe, WifiRelayCommandsComponent],
  host: { class: 'card' },
})
export class WifiRelaySettingsComponent {
  readonly wifiRelaySettings = input.required<WifiRelaySettingsViewModel>();

  readonly editRequested = output<void>();
}
