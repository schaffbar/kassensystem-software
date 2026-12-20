import { Component, computed, inject, input } from '@angular/core';

import { MatDialogRef } from '@angular/material/dialog';

import { ToolCertificationsApiService } from '../../../shared/api/tool-certifications/tool-certifications.api-service';
import { DeleteToolDialogModalComponent, DeleteToolDialogViewModel } from './delete-tool-dialog-modal.component';

@Component({
  selector: 'schbar-delete-tool-dialog-container',
  templateUrl: './delete-tool-dialog-container.component.html',
  imports: [DeleteToolDialogModalComponent],
})
export class DeleteToolDialogContainerComponent {
  private readonly dialogRef = inject(MatDialogRef<DeleteToolDialogContainerComponent, boolean>);

  readonly toolId = input.required<string>();
  // what the caller knows of the tool – the dialog loads only the certifications, they must be current
  readonly viewModel = input.required<DeleteToolDialogViewModel>();

  // a running tool cannot be deleted – then there is nothing to count
  private readonly certificationsResource = inject(ToolCertificationsApiService).toolCertificationsByToolResource(() =>
    this.viewModel().usedBy ? null : this.toolId(),
  );

  protected readonly isLoading = computed(() => this.certificationsResource.isLoading());
  protected readonly hasLoadError = computed(() => !!this.certificationsResource.error());
  // every status counts – deleting the tool deletes all its certifications
  protected readonly certificationsCount = computed(() =>
    this.certificationsResource.hasValue() ? this.certificationsResource.value().length : null,
  );

  // --------------------------------------------------------------------------
  // actions

  protected closeConfirmed(): void {
    this.dialogRef.close(true);
  }

  protected closeCancelled(): void {
    this.dialogRef.close(false);
  }
}
