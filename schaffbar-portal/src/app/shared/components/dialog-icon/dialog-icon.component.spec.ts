import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { beforeEach, describe, expect, it } from 'vitest';

import { DialogIconComponent } from './dialog-icon.component';

describe('DialogIconComponent', () => {
  let fixture: ComponentFixture<DialogIconComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DialogIconComponent],
      providers: [provideZonelessChangeDetection()],
    });
    fixture = TestBed.createComponent(DialogIconComponent);
  });

  it('should show the icon in the tone', async () => {
    fixture.componentRef.setInput('tone', 'warn');
    fixture.componentRef.setInput('icon', 'lock');
    await fixture.whenStable();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.classList).toContain('tone-warn');
    expect(host.querySelector('mat-icon')?.textContent?.trim()).toBe('lock');
    expect(host.querySelector('mat-icon')?.getAttribute('aria-hidden')).toBe('true');
  });
});
