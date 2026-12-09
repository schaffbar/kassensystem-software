import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { TranslatePipe } from '@ngx-translate/core';

import { ROUTE, TOOL_DETAIL_TAB } from '../../../app.routes';
import { DangerZoneComponent } from '../../../shared/components/danger-zone/danger-zone.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { RowMenuComponent } from '../../../shared/components/row-menu/row-menu.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ConfirmDeleteDialogService } from '../../../shared/dialogs/confirm-delete-dialog/confirm-delete-dialog.service';
import { DIALOG_WIDTH, FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { RfidReaderDetailInfoComponent } from '../../components/rfid-reader-detail-info/rfid-reader-detail-info.component';
import {
  RfidReaderDetailTypeComponent,
  RfidReaderDetailTypeViewModel,
} from '../../components/rfid-reader-detail-type/rfid-reader-detail-type.component';
import {
  UpdateRfidReaderDialogData,
  UpdateRfidReaderFormComponent,
} from '../../components/update-rfid-reader-form/update-rfid-reader-form.component';
import { RfidReaderTypeIconPipe } from '../../rfid-reader-type-icon.pipe';
import { RfidReaderTypeKeyPipe } from '../../rfid-reader-type-key.pipe';
import {
  canChangeRfidReaderType,
  canDeleteRfidReader,
  ChangeRfidReaderTypeCommand,
  DeleteRfidReaderCommand,
  RfidReaderListItem,
  UpdateRfidReaderCommand,
} from '../../rfid-reader.model';
import { RfidReadersStore } from '../../rfid-readers.store';
import { RfidReaderDetailStore } from './rfid-reader-detail.store';

@Component({
  selector: 'schbar-rfid-reader-detail',
  templateUrl: './rfid-reader-detail.component.html',
  styleUrl: './rfid-reader-detail.component.scss',
  imports: [
    RfidReaderDetailInfoComponent,
    RfidReaderDetailTypeComponent,
    PageHeaderComponent,
    StatusBadgeComponent,
    RowMenuComponent,
    DangerZoneComponent,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    RouterLink,
    TranslatePipe,
    RfidReaderTypeKeyPipe,
    RfidReaderTypeIconPipe,
  ],
  providers: [RfidReaderDetailStore],
})
export class RfidReaderDetailComponent {
  protected readonly detailsStore = inject(RfidReaderDetailStore);
  private readonly rfidReadersStore = inject(RfidReadersStore);
  private readonly dialog = inject(MatDialog);
  private readonly confirmDeleteDialog = inject(ConfirmDeleteDialogService);

  readonly id = input.required<string>();

  protected readonly rfidReadersLink = `/${ROUTE.RFID_READERS}`;
  protected readonly toolsLink = `/${ROUTE.TOOLS}`;
  protected readonly hardwareTab = { tab: TOOL_DETAIL_TAB.HARDWARE };
  protected readonly canDeleteRfidReader = canDeleteRfidReader;

  protected readonly rfidReaderDetailType = computed(() => {
    const rfidReader = this.detailsStore.rfidReader();
    return rfidReader ? toRfidReaderDetailTypeViewModel(rfidReader) : null;
  });

  constructor() {
    this.detailsStore.setRfidReaderId(this.id);
    this.rfidReadersStore.reloadRfidReaders();
  }

  // --------------------------------------------------------------------------
  // actions

  protected reloadRfidReader(): void {
    this.detailsStore.reloadRfidReader();
    this.rfidReadersStore.reloadRfidReaders();
  }

  protected editRfidReader(): void {
    const rfidReader = this.detailsStore.rfidReader();
    if (!rfidReader) return;

    const dialogRef = this.dialog.open<
      UpdateRfidReaderFormComponent,
      UpdateRfidReaderDialogData,
      UpdateRfidReaderCommand
    >(UpdateRfidReaderFormComponent, {
      ...FORM_DIALOG_CONFIG,
      minWidth: DIALOG_WIDTH.medium,
      data: { rfidReader, existingRfidReaders: this.rfidReadersStore.rfidReaders },
    });

    dialogRef.afterClosed().subscribe((command) => {
      if (command) {
        this.detailsStore.updateRfidReader(command);
      }
    });
  }

  protected changeRfidReaderType(command: ChangeRfidReaderTypeCommand): void {
    this.detailsStore.changeRfidReaderType(command);
  }

  protected deleteRfidReader(): void {
    const rfidReader = this.detailsStore.rfidReader();
    if (!rfidReader || !canDeleteRfidReader(rfidReader)) return;

    this.confirmDeleteDialog
      .open({
        title: 'rfidReaders.dialogs.deleteRfidReader.title',
        entity: rfidReader.name || rfidReader.macAddress,
        message: 'rfidReaders.dialogs.deleteRfidReader.message',
        confirmLabel: 'rfidReaders.dialogs.deleteRfidReader.confirm',
      })
      .subscribe((confirmed) => {
        if (confirmed) {
          const command: DeleteRfidReaderCommand = { rfidReaderId: rfidReader.id };
          this.detailsStore.deleteRfidReader(command);
        }
      });
  }
}

// ----------------------------------------------------------------------------
// mappers

function toRfidReaderDetailTypeViewModel(rfidReader: RfidReaderListItem): RfidReaderDetailTypeViewModel {
  return {
    id: rfidReader.id,
    type: rfidReader.type,
    lockingTool: canChangeRfidReaderType(rfidReader) ? null : rfidReader.assignedTool,
  };
}
