import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TranslatePipe } from '@ngx-translate/core';

import { ROUTE } from '../../../app.routes';
import { DangerZoneComponent } from '../../../shared/components/danger-zone/danger-zone.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { RowMenuComponent } from '../../../shared/components/row-menu/row-menu.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { DIALOG_WIDTH, FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { WifiRelayState } from '../../../shared/models/wifi-relay-state';
import { OrDashPipe } from '../../../shared/pipes/or-dash.pipe';
import {
  DeleteWifiRelayDialogChoice,
  DeleteWifiRelayDialogState,
} from '../../components/delete-wifi-relay-dialog/delete-wifi-relay-dialog-modal.component';
import { DeleteWifiRelayDialogService } from '../../components/delete-wifi-relay-dialog/delete-wifi-relay-dialog.service';
import { SwitchOffWifiRelayDialogState } from '../../components/switch-off-wifi-relay-dialog/switch-off-wifi-relay-dialog-modal.component';
import { SwitchOffWifiRelayDialogService } from '../../components/switch-off-wifi-relay-dialog/switch-off-wifi-relay-dialog.service';
import {
  UpdateWifiRelayDialogData,
  UpdateWifiRelayFormComponent,
} from '../../components/update-wifi-relay-form/update-wifi-relay-form.component';
import {
  WifiRelayConnectionTestBannerComponent,
  WifiRelayConnectionTestBannerViewModel,
} from '../../components/wifi-relay-connection-test-banner/wifi-relay-connection-test-banner.component';
import { WifiRelaySettingsComponent } from '../../components/wifi-relay-settings/wifi-relay-settings.component';
import {
  WifiRelayStateCardComponent,
  WifiRelayStateCardViewModel,
} from '../../components/wifi-relay-state-card/wifi-relay-state-card.component';
import { WifiRelayTypeKeyPipe } from '../../wifi-relay-type-key.pipe';
import {
  DeleteWifiRelayCommand,
  DeleteWifiRelayResult,
  SwitchOffWifiRelayCommand,
  SwitchOffWifiRelayResult,
  UpdateWifiRelayCommand,
  WifiRelay,
  WifiRelayConnectionTest,
  WifiRelayCurrentState,
  wifiRelayOutput,
} from '../../wifi-relay.model';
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
    MatMenuModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    OrDashPipe,
    WifiRelayTypeKeyPipe,
    PageHeaderComponent,
    EmptyStateComponent,
    StatusBadgeComponent,
    RowMenuComponent,
    DangerZoneComponent,
    WifiRelaySettingsComponent,
    WifiRelayStateCardComponent,
    WifiRelayConnectionTestBannerComponent,
  ],
  providers: [WifiRelayDetailStore],
})
export class WifiRelayDetailComponent {
  protected readonly detailsStore = inject(WifiRelayDetailStore);
  private readonly wifiRelaysStore = inject(WifiRelaysStore);
  private readonly dialog = inject(MatDialog);
  private readonly switchOffWifiRelayDialog = inject(SwitchOffWifiRelayDialogService);
  private readonly deleteWifiRelayDialog = inject(DeleteWifiRelayDialogService);

  readonly id = input.required<string>();

  protected readonly wifiRelaysLink = `/${ROUTE.WIFI_RELAYS}`;

  protected readonly connectionTestBanner = computed(() =>
    toWifiRelayConnectionTestBannerViewModel(
      this.detailsStore.isTestingWifiRelayConnection(),
      this.detailsStore.wifiRelayConnectionTest(),
      this.detailsStore.wifiRelay(),
    ),
  );

  protected readonly stateCard = computed(() => {
    const wifiRelay = this.detailsStore.wifiRelay();
    return wifiRelay
      ? toWifiRelayStateCardViewModel(
          wifiRelay,
          this.detailsStore.currentWifiRelayState(),
          this.detailsStore.isQueryingWifiRelayState(),
          this.detailsStore.hasWifiRelayStateLoadError(),
          this.connectionTestBanner(),
          this.detailsStore.canSwitchOffWifiRelay(),
        )
      : null;
  });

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

  protected reloadWifiRelayState(): void {
    this.detailsStore.reloadWifiRelayState();
  }

  protected testWifiRelayConnection(): void {
    this.detailsStore.testWifiRelayConnection();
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

  // stays open while the relay is switched off: the dialog follows the request of the store and closes once the
  // relay is off
  protected switchOffWifiRelay(): void {
    const wifiRelay = this.detailsStore.wifiRelay();
    if (!wifiRelay) return;

    this.detailsStore.clearSwitchOffWifiRelayResult();
    const command: SwitchOffWifiRelayCommand = { wifiRelayId: wifiRelay.id };
    this.switchOffWifiRelayDialog
      .open(
        { type: wifiRelay.type, ipAddress: wifiRelay.ipAddress },
        computed(() =>
          toSwitchOffWifiRelayDialogState(
            this.detailsStore.switchOffWifiRelay.isPending(),
            this.detailsStore.switchOffWifiRelayResult(),
          ),
        ),
        () => this.detailsStore.switchOffWifiRelay(command),
      )
      .subscribe(() => {
        // after a failed attempt the tile would still say "Eingeschaltet" next to „Relais ausschalten …“ – it shows
        // what the relay says now (decided 2026-12-26, issue #51); after switching off the store asks already
        if (isFailedSwitchOff(this.detailsStore.switchOffWifiRelayResult())) {
          this.detailsStore.reloadWifiRelayState();
        }
      });
  }

  // like the switch-off; the store goes to the list once the relay is deleted
  protected deleteWifiRelay(): void {
    const wifiRelay = this.detailsStore.wifiRelay();
    if (!wifiRelay) return;

    this.detailsStore.clearDeleteWifiRelayResult();
    this.deleteWifiRelayDialog.open(
      { type: wifiRelay.type, ipAddress: wifiRelay.ipAddress },
      computed(() =>
        toDeleteWifiRelayDialogState(
          this.detailsStore.deleteWifiRelay.isPending(),
          this.detailsStore.deleteWifiRelayResult(),
        ),
      ),
      (choice: DeleteWifiRelayDialogChoice) => {
        const command: DeleteWifiRelayCommand = { wifiRelayId: wifiRelay.id, force: choice.force };
        this.detailsStore.deleteWifiRelay(command);
      },
    );
  }
}

// ----------------------------------------------------------------------------
// mappers

// the banner shows the running test, otherwise the result of the last one – null before the first test
function toWifiRelayConnectionTestBannerViewModel(
  isTesting: boolean,
  test: WifiRelayConnectionTest | null,
  wifiRelay: WifiRelay | null,
): WifiRelayConnectionTestBannerViewModel | null {
  if (isTesting) return { result: 'testing' };
  if (!test || !wifiRelay) return null;
  return test.state === WifiRelayState.Unreachable
    ? { result: 'offline', testedAt: test.testedAt, ipAddress: wifiRelay.ipAddress }
    : { result: 'online', responseTimeInMillis: test.responseTimeInMillis, testedAt: test.testedAt };
}

function toWifiRelayStateCardViewModel(
  wifiRelay: WifiRelay,
  current: WifiRelayCurrentState | null,
  isQuerying: boolean,
  hasLoadError: boolean,
  connectionTestBanner: WifiRelayConnectionTestBannerViewModel | null,
  canSwitchOff: boolean,
): WifiRelayStateCardViewModel {
  return {
    state: current?.state ?? null,
    askedAt: current?.askedAt ?? null,
    output: wifiRelayOutput(wifiRelay.type),
    isQuerying,
    hasLoadError,
    // the offline banner already says that the relay does not answer and what to check; while a test runs the hint
    // stays hidden, so the card does not grow and shrink again with the next result (decided 2026-12-26)
    showsUnknownHint:
      current?.state === WifiRelayState.Unreachable &&
      connectionTestBanner?.result !== 'offline' &&
      connectionTestBanner?.result !== 'testing',
    showsSwitchOff: canSwitchOff,
  };
}

function toSwitchOffWifiRelayDialogState(
  isPending: boolean,
  result: SwitchOffWifiRelayResult | null,
): SwitchOffWifiRelayDialogState {
  return isPending ? 'switchingOff' : (result ?? 'confirm');
}

function toDeleteWifiRelayDialogState(
  isPending: boolean,
  result: DeleteWifiRelayResult | null,
): DeleteWifiRelayDialogState {
  return isPending ? 'deleting' : (result ?? 'confirm');
}

// ----------------------------------------------------------------------------
// helper

function isFailedSwitchOff(result: SwitchOffWifiRelayResult | null): boolean {
  return result === 'notSwitchedOff' || result === 'failed';
}
