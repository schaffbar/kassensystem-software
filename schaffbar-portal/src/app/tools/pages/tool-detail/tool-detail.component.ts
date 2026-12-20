import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTabsModule } from '@angular/material/tabs';

import { TranslatePipe } from '@ngx-translate/core';

import { ROUTE, TOOL_DETAIL_TAB, USER_DETAIL_TAB } from '../../../app.routes';
import { CertificationRequirementBadgeComponent } from '../../../shared/components/certification-requirement-badge/certification-requirement-badge.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { RowMenuComponent } from '../../../shared/components/row-menu/row-menu.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ToolAreaKeyPipe } from '../../../shared/pipes/tool-area-key.pipe';
import { DeleteToolDialogViewModel } from '../../components/delete-tool-dialog/delete-tool-dialog-modal.component';
import { DeleteToolDialogService } from '../../components/delete-tool-dialog/delete-tool-dialog.service';
import { canDeleteTool, DeleteToolCommand, Tool, ToolUser } from '../../tool.model';
import { ToolsStore } from '../../tools.store';
import { openUpdateToolForm } from './open-update-tool-form';
import { ToolDetailTabCertificationsComponent } from './tool-detail-tab-certifications/tool-detail-tab-certifications.component';
import { ToolDetailTabConfigurationComponent } from './tool-detail-tab-configuration/tool-detail-tab-configuration.component';
import { ToolDetailTabInfoComponent } from './tool-detail-tab-info/tool-detail-tab-info.component';
import { ToolDetailStore } from './tool-detail.store';

const HARDWARE_TAB = 2;

@Component({
  selector: 'schbar-tool-detail',
  templateUrl: './tool-detail.component.html',
  styleUrl: './tool-detail.component.scss',
  imports: [
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    TranslatePipe,
    PageHeaderComponent,
    RowMenuComponent,
    StatusBadgeComponent,
    CertificationRequirementBadgeComponent,
    ToolAreaKeyPipe,
    ToolDetailTabInfoComponent,
    ToolDetailTabCertificationsComponent,
    ToolDetailTabConfigurationComponent,
  ],
  providers: [ToolDetailStore],
})
export class ToolDetailComponent {
  protected readonly detailsStore = inject(ToolDetailStore);
  private readonly toolsStore = inject(ToolsStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly deleteToolDialog = inject(DeleteToolDialogService);

  // id and tab come from the route parameters
  readonly id = input.required<string>();
  readonly tab = input<string>();

  protected readonly toolsLink = `/${ROUTE.TOOLS}`;
  protected readonly selectedTab = linkedSignal<number>(() =>
    this.tab() === TOOL_DETAIL_TAB.HARDWARE ? HARDWARE_TAB : 0,
  );

  // the tool list knows from the active tools who is using the tool right now
  private readonly toolListItem = computed(
    () => this.toolsStore.tools().find((tool) => tool.id === this.detailsStore.tool()?.id) ?? null,
  );
  protected readonly usedBy = computed(() => this.toolListItem()?.usedBy ?? null);
  protected readonly canDeleteTool = computed(() => {
    const tool = this.toolListItem();
    return !tool || canDeleteTool(tool);
  });

  constructor() {
    this.detailsStore.setToolId(this.id);
    this.toolsStore.reloadTools();
  }

  // --------------------------------------------------------------------------
  // actions

  protected reloadTool(): void {
    this.detailsStore.reloadTool();
    this.toolsStore.reloadTools();
  }

  protected showHardware(): void {
    this.selectedTab.set(HARDWARE_TAB);
  }

  protected editTool(): void {
    const tool = this.detailsStore.tool();
    if (!tool) return;

    openUpdateToolForm(this.dialog, {
      tool,
      activeCertificationsCount: this.detailsStore.activeCertificationsCount(),
      existingTools: this.toolsStore.tools,
    }).subscribe((command) => {
      if (command) {
        this.detailsStore.updateTool(command);
      }
    });
  }

  // offered only while the tool is free (T-17) – the danger zone explains it otherwise
  protected deleteTool(): void {
    const tool = this.detailsStore.tool();
    if (!tool) return;

    const usedBy = this.usedBy();
    if (this.canDeleteTool()) {
      this.confirmToolDeletion(tool);
    } else if (usedBy) {
      this.explainToolInUse(tool, usedBy);
    }
  }

  // --------------------------------------------------------------------------
  // helper

  private confirmToolDeletion(tool: Tool): void {
    this.deleteToolDialog.open(tool.id, toDeleteToolDialogViewModel(tool, null)).subscribe((confirmed) => {
      if (confirmed) {
        const command: DeleteToolCommand = { toolId: tool.id };
        this.detailsStore.deleteTool(command);
      } else {
        // the dialog loaded the certifications itself and may have counted more than the page shows
        this.detailsStore.reloadTool();
      }
    });
  }

  private explainToolInUse(tool: Tool, usedBy: ToolUser): void {
    this.deleteToolDialog.open(tool.id, toDeleteToolDialogViewModel(tool, usedBy)).subscribe((confirmed) => {
      if (confirmed) {
        void this.router.navigate([ROUTE.USERS, usedBy.userId], {
          queryParams: { tab: USER_DETAIL_TAB.OPEN_SESSION },
        });
      }
    });
  }
}

// ----------------------------------------------------------------------------
// mappers

function toDeleteToolDialogViewModel(tool: Tool, usedBy: ToolUser | null): DeleteToolDialogViewModel {
  return {
    toolName: tool.name,
    hasRfidReader: !!tool.rfidReaderId,
    hasWlanRelais: !!tool.wlanRelaisType,
    usedBy: usedBy?.name ?? null,
  };
}
