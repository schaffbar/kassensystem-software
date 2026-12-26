import { DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TranslatePipe } from '@ngx-translate/core';

import { WifiRelayState } from '../../../shared/models/wifi-relay-state';

export interface WifiRelayStateCardViewModel {
  // null while nobody has answered yet – the first query or after a failed one
  state: WifiRelayState | null;
  askedAt: Date | null;
  // what the relay calls its output: Gen1 "relay", Gen3 "switch"
  output: 'relay' | 'switch';
  isQuerying: boolean;
  hasLoadError: boolean;
  showsUnknownHint: boolean;
  // „Relais ausschalten …“ – only while the tile shows the relay on
  showsSwitchOff: boolean;
}

@Component({
  selector: 'schbar-wifi-relay-state-card',
  templateUrl: './wifi-relay-state-card.component.html',
  styleUrl: './wifi-relay-state-card.component.scss',
  imports: [DatePipe, MatButtonModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  host: { class: 'card' },
})
export class WifiRelayStateCardComponent {
  readonly wifiRelayStateCard = input.required<WifiRelayStateCardViewModel>();

  readonly stateQueryRequested = output<void>();
  // opens the switch-off dialog – the page decides how
  readonly switchOffRequested = output<void>();

  protected readonly tile = computed(() => toTile(this.wifiRelayStateCard()));
}

// ----------------------------------------------------------------------------
// helper

const KEYS = 'wifiRelays.pages.wifiRelayDetails.state';

interface Tile {
  tone: 'on' | 'off' | 'unreachable';
  valueKey: string;
  detailKey: string;
}

function toTile(card: WifiRelayStateCardViewModel): Tile | null {
  switch (card.state) {
    case WifiRelayState.On:
      return { tone: 'on', valueKey: `${KEYS}.states.ON`, detailKey: `${KEYS}.details.${card.output}.ON` };
    case WifiRelayState.Off:
      return { tone: 'off', valueKey: `${KEYS}.states.OFF`, detailKey: `${KEYS}.details.${card.output}.OFF` };
    case WifiRelayState.Unreachable:
      return { tone: 'unreachable', valueKey: `${KEYS}.states.UNREACHABLE`, detailKey: `${KEYS}.details.UNREACHABLE` };
    case null:
      return null;
  }
}
