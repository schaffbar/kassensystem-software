import { afterRenderEffect, Component, computed, ElementRef, input, output, untracked, viewChild } from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TranslatePipe } from '@ngx-translate/core';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { WifiRelayTypeKeyPipe } from '../../wifi-relay-type-key.pipe';

export interface SwitchOffWifiRelayDialogViewModel {
  type: WifiRelayType;
  ipAddress: string;
}

// switchedOff: the request has succeeded, the dialog is about to close; notSwitchedOff: the relay did not confirm
// (WR-7); failed: any other failure of the request
export type SwitchOffWifiRelayDialogState = 'confirm' | 'switchingOff' | 'switchedOff' | 'notSwitchedOff' | 'failed';

@Component({
  selector: 'schbar-switch-off-wifi-relay-dialog-modal',
  templateUrl: './switch-off-wifi-relay-dialog-modal.component.html',
  styleUrl: './switch-off-wifi-relay-dialog-modal.component.scss',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    WifiRelayTypeKeyPipe,
  ],
})
export class SwitchOffWifiRelayDialogModalComponent {
  readonly viewModel = input.required<SwitchOffWifiRelayDialogViewModel>();
  // follows the request of the page while the dialog is open
  readonly state = input<SwitchOffWifiRelayDialogState>('confirm');

  // switch off – again after a failure
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly content = viewChild.required('content', { read: ElementRef<HTMLElement> });
  private readonly cancelButton = viewChild.required('cancelButton', { read: ElementRef<HTMLButtonElement> });

  protected readonly isSwitchingOff = computed(() => this.state() === 'switchingOff' || this.state() === 'switchedOff');
  protected readonly hasFailed = computed(() => this.state() === 'notSwitchedOff' || this.state() === 'failed');
  protected readonly confirmLabel = computed(() => {
    if (this.isSwitchingOff()) return 'wifiRelays.dialogs.switchOffWifiRelay.switchingOff';
    return this.hasFailed()
      ? 'wifiRelays.dialogs.switchOffWifiRelay.retry'
      : 'wifiRelays.dialogs.switchOffWifiRelay.confirm';
  });

  constructor() {
    // both buttons are disabled while switching off: the focus stays in the dialog instead of falling to the page,
    // where the dialog's focus trap would look for the disabled "Abbrechen" (decided 2026-12-26) – after a failure it
    // goes back to "Schließen", as at the start: an accidental Enter must not switch again
    afterRenderEffect(() => {
      const isSwitchingOff = this.isSwitchingOff();
      const hasFailed = this.hasFailed();
      untracked(() => {
        if (isSwitchingOff) this.content().nativeElement.focus();
        if (hasFailed) this.cancelButton().nativeElement.focus();
      });
    });
  }
}
