import { Component, input } from '@angular/core';

import { TranslatePipe } from '@ngx-translate/core';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { wifiRelayCommands } from '../../wifi-relay.model';

@Component({
  selector: 'schbar-wifi-relay-commands',
  templateUrl: './wifi-relay-commands.component.html',
  styleUrl: './wifi-relay-commands.component.scss',
  imports: [TranslatePipe],
})
export class WifiRelayCommandsComponent {
  readonly type = input.required<WifiRelayType>();
  // '' while nothing is typed – the URLs then show a placeholder for it
  readonly ipAddress = input.required<string>();

  protected readonly wifiRelayCommands = wifiRelayCommands;
}
