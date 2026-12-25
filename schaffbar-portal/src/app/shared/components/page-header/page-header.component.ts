import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { TranslatePipe } from '@ngx-translate/core';

// a parent page in the breadcrumb trail – the current page is the title itself
export interface BreadcrumbViewModel {
  // translated
  label: string;
  link: string;
}

@Component({
  selector: 'schbar-page-header',
  templateUrl: './page-header.component.html',
  styleUrl: './page-header.component.scss',
  imports: [RouterLink, MatIconModule, TranslatePipe],
})
export class PageHeaderComponent {
  // translated, like all texts of the header; null while a detail page has nothing to name (not found) – then only
  // the breadcrumbs back to the list are shown
  readonly title = input<string | null>(null);
  // an IP or MAC address as title, in the monospace font
  readonly monoTitle = input(false);
  readonly subtitle = input<string | null>(null);
  // Material icon in a navy tile in front of the title (detail pages)
  readonly icon = input<string | null>(null);
  // initials in a round navy avatar instead of the icon (a person)
  readonly avatar = input<string | null>(null);
  readonly breadcrumbs = input<BreadcrumbViewModel[]>([]);
}
