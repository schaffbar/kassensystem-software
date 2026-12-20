import { Component, computed, input, output, signal } from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TranslatePipe } from '@ngx-translate/core';

import { DialogIconComponent } from '../../../shared/components/dialog-icon/dialog-icon.component';

export interface DeleteToolDialogViewModel {
  // plain text
  toolName: string;
  // the switch box becomes "Nicht zugeordnet" – the line is shown only when the tool has one
  hasRfidReader: boolean;
  // the line is shown only when the tool has a WLAN relais
  hasWlanRelais: boolean;
  // T-17: the person using the tool right now – the dialog explains why deleting is not possible and offers their
  // session; null while the tool is free
  usedBy: string | null;
}

@Component({
  selector: 'schbar-delete-tool-dialog-modal',
  templateUrl: './delete-tool-dialog-modal.component.html',
  styleUrl: './delete-tool-dialog-modal.component.scss',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatInputModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    DialogIconComponent,
  ],
})
export class DeleteToolDialogModalComponent {
  readonly viewModel = input.required<DeleteToolDialogViewModel>();
  // all certifications of the tool, whatever their status; null while loading or after a load error
  readonly certificationsCount = input<number | null>(null);
  readonly isLoading = input(false);
  readonly hasLoadError = input(false);

  // delete – or, while the tool runs, go to the session of the person using it
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  // deleting a tool removes a lot – the name is typed to confirm
  protected readonly typedName = signal('');

  protected readonly certificationsKey = computed(() =>
    this.certificationsCount() === 1
      ? 'tools.dialogs.deleteTool.consequences.certifications.one'
      : 'tools.dialogs.deleteTool.consequences.certifications.other',
  );
  // as in the artboard: trimmed, ignoring case
  private readonly isNameTyped = computed(
    () => this.typedName().trim().toLowerCase() === this.viewModel().toolName.trim().toLowerCase(),
  );
  protected readonly canDelete = computed(
    () => !this.isLoading() && !this.hasLoadError() && this.certificationsCount() !== null && this.isNameTyped(),
  );

  // --------------------------------------------------------------------------
  // actions

  protected typeToolName(name: string): void {
    this.typedName.set(name);
  }
}
