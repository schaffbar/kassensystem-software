import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { LOCALE_ID, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatButtonHarness } from '@angular/material/button/testing';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CheckInDialogModalComponent,
  CheckInDialogState,
  CheckInDialogViewModel,
} from './check-in-dialog-modal.component';

registerLocaleData(localeDe);

describe('CheckInDialogModalComponent', () => {
  const at = (hours: number, minutes: number) => new Date(2026, 10, 9, hours, minutes);
  const newSession: CheckInDialogViewModel = { userName: 'Anna Becker', openSessionStart: null };

  let fixture: ComponentFixture<CheckInDialogModalComponent>;
  let loader: HarnessLoader;

  beforeEach(async () => {
    // "now" is 15:42 on the day of the test data
    vi.useFakeTimers({ toFake: ['Date'], now: at(15, 42) });

    await TestBed.configureTestingModule({
      imports: [CheckInDialogModalComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: LOCALE_ID, useValue: 'de-DE' },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('de', {
      users: {
        dialogs: {
          checkIn: {
            title: '{{name}} jetzt einchecken?',
            checkedInAt: 'Eingecheckt um {{time}}',
            joinsSession: 'Kommt zur offenen Sitzung dazu (seit {{time}})',
            alreadyIn: { title: '{{name}} ist schon eingecheckt' },
          },
        },
      },
    });
    translate.use('de');

    fixture = TestBed.createComponent(CheckInDialogModalComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => vi.useRealTimers());

  async function render(viewModel: CheckInDialogViewModel, state: CheckInDialogState = 'confirm'): Promise<void> {
    fixture.componentRef.setInput('viewModel', viewModel);
    fixture.componentRef.setInput('state', state);
    await fixture.whenStable();
  }

  function text(selector: string): string {
    return (fixture.nativeElement.querySelector(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  async function buttons(): Promise<string[]> {
    return Promise.all((await loader.getAllHarnesses(MatButtonHarness)).map((button) => button.getText()));
  }

  const confirmButton = () => loader.getHarness(MatButtonHarness.with({ appearance: 'filled' }));

  it('should ask with the name and check in now, starting a new session (WU-4)', async () => {
    await render(newSession);

    expect(text('h2')).toBe('Anna Becker jetzt einchecken?');
    expect(text('.message')).toBe('users.dialogs.checkIn.message');
    expect(text('.time')).toBe('Eingecheckt um 15:42');
    expect(text('.session')).toBe('users.dialogs.checkIn.newSession');
    expect(fixture.nativeElement.querySelector('.notice')).toBeNull();
    expect(await buttons()).toEqual(['shared.actions.cancel', 'users.dialogs.checkIn.confirm']);
  });

  it('should name the start of the open session the visit joins', async () => {
    await render({ userName: 'Anna Becker', openSessionStart: at(9, 30) });

    expect(text('.session')).toBe('Kommt zur offenen Sitzung dazu (seit 09:30)');
  });

  it('should focus "Einchecken" – a wrong check-in is harmless and visible at once', async () => {
    await render(newSession);

    expect(fixture.nativeElement.querySelector('[cdkFocusInitial]').textContent.trim()).toBe(
      'users.dialogs.checkIn.confirm',
    );
  });

  it.each(['saving', 'checkedIn'] as const)(
    'should show the spinner and disable the button while %s',
    async (state) => {
      await render(newSession, state);

      const confirm = await confirmButton();
      expect(await confirm.isDisabled()).toBe(true);
      expect(await confirm.getText()).toBe('users.dialogs.checkIn.saving');
      expect(fixture.nativeElement.querySelector('.button-spinner')).not.toBeNull();
    },
  );

  it('should explain "already in" and offer only "Schließen"', async () => {
    await render(newSession, 'alreadyIn');

    expect(text('.notice.already-in')).toBe(
      'info Anna Becker ist schon eingecheckt users.dialogs.checkIn.alreadyIn.message',
    );
    expect(await buttons()).toEqual(['shared.actions.close']);
  });

  it('should explain a failure and offer to try again', async () => {
    await render(newSession, 'failed');

    expect(text('.notice.failed')).toBe('errorusers.dialogs.checkIn.failed.titleusers.dialogs.checkIn.failed.message');
    const confirm = await confirmButton();
    expect(await confirm.getText()).toBe('users.dialogs.checkIn.retry');
    expect(await confirm.isDisabled()).toBe(false);
  });

  it('should move the focus to "Schließen" when the person is already in', async () => {
    await render(newSession, 'saving');

    await render(newSession, 'alreadyIn');

    expect(document.activeElement?.textContent?.trim()).toBe('shared.actions.close');
  });

  it('should move the focus to "Erneut versuchen" after a failure', async () => {
    await render(newSession, 'saving');

    await render(newSession, 'failed');

    expect(document.activeElement?.textContent?.trim()).toBe('users.dialogs.checkIn.retry');
  });

  it('should emit confirmed and cancelled', async () => {
    await render(newSession);
    const confirmed = vi.fn();
    const cancelled = vi.fn();
    fixture.componentInstance.confirmed.subscribe(confirmed);
    fixture.componentInstance.cancelled.subscribe(cancelled);

    await (await confirmButton()).click();
    await (await loader.getHarness(MatButtonHarness.with({ text: 'shared.actions.cancel' }))).click();

    expect(confirmed).toHaveBeenCalledOnce();
    expect(cancelled).toHaveBeenCalledOnce();
  });
});
