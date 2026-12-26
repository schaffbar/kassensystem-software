import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TranslatePipe } from '@ngx-translate/core';

import { OrDashPipe } from '../../../shared/pipes/or-dash.pipe';

export type WifiRelayConnectionTestBannerViewModel =
  | { result: 'testing' }
  // the backend sends it with every answer of the relay – a dash only if it ever did not
  | { result: 'online'; responseTimeInMillis: number | null; testedAt: Date }
  | { result: 'offline'; testedAt: Date; ipAddress: string };

@Component({
  selector: 'schbar-wifi-relay-connection-test-banner',
  templateUrl: './wifi-relay-connection-test-banner.component.html',
  styleUrl: './wifi-relay-connection-test-banner.component.scss',
  imports: [DatePipe, MatButtonModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe, OrDashPipe],
})
export class WifiRelayConnectionTestBannerComponent {
  readonly wifiRelayConnectionTestBanner = input.required<WifiRelayConnectionTestBannerViewModel>();

  readonly connectionTestRequested = output<void>();
}
