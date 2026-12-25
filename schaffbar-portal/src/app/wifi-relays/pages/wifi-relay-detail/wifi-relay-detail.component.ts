import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { TranslatePipe } from '@ngx-translate/core';

import { ROUTE } from '../../../app.routes';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { DIALOG_WIDTH, FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { OrDashPipe } from '../../../shared/pipes/or-dash.pipe';
import {
  UpdateWifiRelayDialogData,
  UpdateWifiRelayFormComponent,
} from '../../components/update-wifi-relay-form/update-wifi-relay-form.component';
import { WifiRelaySettingsComponent } from '../../components/wifi-relay-settings/wifi-relay-settings.component';
import { WifiRelayTypeKeyPipe } from '../../wifi-relay-type-key.pipe';
import { UpdateWifiRelayCommand } from '../../wifi-relay.model';
import { WifiRelaysStore } from '../../wifi-relays.store';
import { WifiRelayDetailStore } from './wifi-relay-detail.store';

@Component({
  selector: 'schbar-wifi-relay-detail',
  templateUrl: './wifi-relay-detail.component.html',
  styleUrl: './wifi-relay-detail.component.scss',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    TranslatePipe,
    OrDashPipe,
    WifiRelayTypeKeyPipe,
    PageHeaderComponent,
    EmptyStateComponent,
    StatusBadgeComponent,
    WifiRelaySettingsComponent,
  ],
  providers: [WifiRelayDetailStore],
})
export class WifiRelayDetailComponent {
  protected readonly detailsStore = inject(WifiRelayDetailStore);
  private readonly wifiRelaysStore = inject(WifiRelaysStore);
  private readonly dialog = inject(MatDialog);

  readonly id = input.required<string>();

  protected readonly wifiRelaysLink = `/${ROUTE.WIFI_RELAYS}`;

  constructor() {
    this.detailsStore.setWifiRelayId(this.id);
    // the other relays, for the IP address check of the edit dialog (WR-3)
    this.wifiRelaysStore.reloadWifiRelays();
  }

  // --------------------------------------------------------------------------
  // actions

  protected reloadWifiRelay(): void {
    this.detailsStore.reloadWifiRelay();
    this.wifiRelaysStore.reloadWifiRelays();
  }

  protected editWifiRelay(): void {
    const wifiRelay = this.detailsStore.wifiRelay();
    if (!wifiRelay) return;

    const dialogRef = this.dialog.open<UpdateWifiRelayFormComponent, UpdateWifiRelayDialogData, UpdateWifiRelayCommand>(
      UpdateWifiRelayFormComponent,
      {
        ...FORM_DIALOG_CONFIG,
        minWidth: DIALOG_WIDTH.medium,
        data: { wifiRelay, existingWifiRelays: this.wifiRelaysStore.wifiRelays },
      },
    );

    dialogRef.afterClosed().subscribe((command) => {
      if (command) {
        this.detailsStore.updateWifiRelay(command);
      }
    });
  }
}
