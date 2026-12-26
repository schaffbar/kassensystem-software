import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';

import { TranslatePipe } from '@ngx-translate/core';

import { ROUTE } from '../../../app.routes';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { RowMenuComponent } from '../../../shared/components/row-menu/row-menu.component';
import { DIALOG_WIDTH, FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { OrDashPipe } from '../../../shared/pipes/or-dash.pipe';
import {
  DeleteWifiRelayDialogChoice,
  DeleteWifiRelayDialogState,
} from '../../components/delete-wifi-relay-dialog/delete-wifi-relay-dialog-modal.component';
import { DeleteWifiRelayDialogService } from '../../components/delete-wifi-relay-dialog/delete-wifi-relay-dialog.service';
import {
  NewWifiRelayDialogData,
  NewWifiRelayFormComponent,
} from '../../components/new-wifi-relay-form/new-wifi-relay-form.component';
import { WifiRelayTypeKeyPipe } from '../../wifi-relay-type-key.pipe';
import {
  compareIpAddresses,
  CreateWifiRelayCommand,
  DeleteWifiRelayCommand,
  DeleteWifiRelayResult,
  WifiRelay,
} from '../../wifi-relay.model';
import { WifiRelaysStore } from '../../wifi-relays.store';

@Component({
  selector: 'schbar-wifi-relay-list',
  templateUrl: './wifi-relay-list.component.html',
  styleUrl: './wifi-relay-list.component.scss',
  imports: [
    RouterLink,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
    MatTableModule,
    TranslatePipe,
    OrDashPipe,
    WifiRelayTypeKeyPipe,
    PageHeaderComponent,
    EmptyStateComponent,
    RowMenuComponent,
  ],
})
export class WifiRelayListComponent {
  protected readonly store = inject(WifiRelaysStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly deleteWifiRelayDialog = inject(DeleteWifiRelayDialogService);

  protected readonly searchText = signal('');

  protected readonly columns = ['type', 'ipAddress', 'socketName', 'actions'];
  protected readonly wifiRelaysLink = `/${ROUTE.WIFI_RELAYS}`;

  protected readonly wifiRelaysCount = computed(() => this.store.wifiRelays().length);
  protected readonly subtitleKey = computed(() =>
    this.wifiRelaysCount() === 1
      ? 'wifiRelays.pages.wifiRelayList.subtitleOne'
      : 'wifiRelays.pages.wifiRelayList.subtitle',
  );
  protected readonly isEmpty = computed(
    () => !this.store.isLoading() && !this.store.hasLoadError() && this.wifiRelaysCount() === 0,
  );

  protected readonly shownWifiRelays = computed(() => {
    const searchText = this.searchText().trim().toLowerCase();
    return this.store
      .wifiRelays()
      .filter((wifiRelay) => !searchText || toSearchText(wifiRelay).includes(searchText))
      .sort((a, b) => compareIpAddresses(a.ipAddress, b.ipAddress));
  });

  protected readonly hasNoResults = computed(() => this.wifiRelaysCount() > 0 && this.shownWifiRelays().length === 0);

  constructor() {
    this.store.reloadWifiRelays();
  }

  // --------------------------------------------------------------------------
  // actions

  protected reloadWifiRelays(): void {
    this.store.reloadWifiRelays();
  }

  protected searchWifiRelays(searchText: string): void {
    this.searchText.set(searchText);
  }

  protected clearSearch(): void {
    this.searchText.set('');
  }

  protected openWifiRelayDetail(wifiRelay: WifiRelay): void {
    this.router.navigate([ROUTE.WIFI_RELAYS, wifiRelay.id]);
  }

  protected createWifiRelay(): void {
    const dialogRef = this.dialog.open<NewWifiRelayFormComponent, NewWifiRelayDialogData, CreateWifiRelayCommand>(
      NewWifiRelayFormComponent,
      {
        ...FORM_DIALOG_CONFIG,
        minWidth: DIALOG_WIDTH.medium,
        data: { existingWifiRelays: this.store.wifiRelays },
      },
    );

    dialogRef.afterClosed().subscribe((command) => {
      if (command) {
        this.store.createWifiRelay(command);
      }
    });
  }

  // stays open while the relay is switched off and deleted: the dialog follows the request of the store and closes
  // once the relay is deleted
  protected deleteWifiRelay(wifiRelay: WifiRelay): void {
    this.store.clearDeleteWifiRelayResult();
    this.deleteWifiRelayDialog.open(
      { type: wifiRelay.type, ipAddress: wifiRelay.ipAddress },
      computed(() =>
        toDeleteWifiRelayDialogState(this.store.deleteWifiRelay.isPending(), this.store.deleteWifiRelayResult()),
      ),
      (choice: DeleteWifiRelayDialogChoice) => {
        const command: DeleteWifiRelayCommand = { wifiRelayId: wifiRelay.id, force: choice.force };
        this.store.deleteWifiRelay(command);
      },
    );
  }
}

// ----------------------------------------------------------------------------
// mappers

function toDeleteWifiRelayDialogState(
  isPending: boolean,
  result: DeleteWifiRelayResult | null,
): DeleteWifiRelayDialogState {
  return isPending ? 'deleting' : (result ?? 'confirm');
}

// ----------------------------------------------------------------------------
// helper

function toSearchText(wifiRelay: WifiRelay): string {
  return [wifiRelay.ipAddress, wifiRelay.socketName].filter(Boolean).join(' ').toLowerCase();
}
