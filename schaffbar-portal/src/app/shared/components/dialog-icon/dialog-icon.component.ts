import { Component, input } from '@angular/core';

import { MatIconModule } from '@angular/material/icon';

// danger: deleting · warn: blocked by a rule · info: blocked by something running
export type DialogIconTone = 'danger' | 'warn' | 'info';

@Component({
  selector: 'schbar-dialog-icon',
  templateUrl: './dialog-icon.component.html',
  styleUrl: './dialog-icon.component.scss',
  imports: [MatIconModule],
  host: {
    '[class]': "'tone-' + tone()",
  },
})
export class DialogIconComponent {
  readonly tone = input.required<DialogIconTone>();
  // Material icon name
  readonly icon = input.required<string>();
}
