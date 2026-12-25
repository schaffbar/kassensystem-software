import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it } from 'vitest';

import { BreadcrumbViewModel, PageHeaderComponent } from './page-header.component';

@Component({
  imports: [PageHeaderComponent],
  template: `
    <schbar-page-header
      [title]="title()"
      [monoTitle]="monoTitle()"
      [subtitle]="subtitle()"
      [icon]="icon()"
      [avatar]="avatar()"
      [breadcrumbs]="breadcrumbs()">
      <span pageHeaderMeta>Aktiv</span>
      <button type="button">Bearbeiten</button>
    </schbar-page-header>
  `,
})
class HostComponent {
  readonly title = signal<string | null>('Bandsäge');
  readonly monoTitle = signal(false);
  readonly subtitle = signal<string | null>(null);
  readonly icon = signal<string | null>(null);
  readonly avatar = signal<string | null>(null);
  readonly breadcrumbs = signal<BreadcrumbViewModel[]>([]);
}

describe('PageHeaderComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideZonelessChangeDetection(), provideRouter([]), provideTranslateService()],
    });
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector);
  }

  it('should show the title and project actions and meta', () => {
    expect(query('h1')?.textContent).toBe('Bandsäge');
    expect(query('.actions button')?.textContent).toBe('Bearbeiten');
    expect(query('.meta [pageHeaderMeta]')?.textContent).toBe('Aktiv');
  });

  it('should show neither subtitle, icon nor breadcrumbs by default', () => {
    expect(query('.subtitle')).toBeNull();
    expect(query('.icon-tile')).toBeNull();
    expect(query('nav')).toBeNull();
  });

  it('should show the icon in front of the title', async () => {
    fixture.componentInstance.icon.set('sensors');
    await fixture.whenStable();

    expect(query('.icon-tile mat-icon')?.textContent).toBe('sensors');
  });

  it('should show the initials of a person instead of the icon', async () => {
    fixture.componentInstance.icon.set('sensors');
    fixture.componentInstance.avatar.set('AB');
    await fixture.whenStable();

    expect(query('.avatar')?.textContent).toBe('AB');
    expect(query('.icon-tile mat-icon')).toBeNull();
  });

  it('should show the subtitle', async () => {
    fixture.componentInstance.subtitle.set('Holz');
    await fixture.whenStable();

    expect(query('.subtitle')?.textContent).toBe('Holz');
  });

  it('should link the breadcrumbs and end with the title as current page', async () => {
    fixture.componentInstance.breadcrumbs.set([{ label: 'Werkzeuge', link: '/tools' }]);
    await fixture.whenStable();

    const link = query('nav a');
    expect(link?.textContent).toBe('Werkzeuge');
    expect(link?.getAttribute('href')).toBe('/tools');
    expect(query('nav [aria-current="page"]')?.textContent).toBe('Bandsäge');
  });

  it('should show an address as title in the monospace font', async () => {
    expect(query('h1')?.classList).not.toContain('mono');

    fixture.componentInstance.title.set('192.168.10.42');
    fixture.componentInstance.monoTitle.set(true);
    await fixture.whenStable();

    expect(query('h1')?.classList).toContain('mono');
  });

  it('should show only the breadcrumbs back without a title', async () => {
    fixture.componentInstance.title.set(null);
    fixture.componentInstance.breadcrumbs.set([{ label: 'WLAN-Relais', link: '/wifi-relays' }]);
    await fixture.whenStable();

    expect(query('nav a')?.textContent).toBe('WLAN-Relais');
    expect(query('nav mat-icon')).toBeNull();
    expect(query('nav [aria-current="page"]')).toBeNull();
    expect(query('h1')).toBeNull();
    expect(query('.actions')).toBeNull();
  });
});
