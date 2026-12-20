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
  CheckOutDialogModalComponent,
  CheckOutDialogState,
  CheckOutDialogViewModel,
} from './check-out-dialog-modal.component';

registerLocaleData(localeDe);

describe('CheckOutDialogModalComponent', () => {
  const at = (hours: number, minutes: number) => new Date(2026, 10, 9, hours, minutes);
  // in the workshop since 14:05 (the session began at 09:30), the lathe runs since 14:40, a deleted tool since 15:00
  const withTools: CheckOutDialogViewModel = {
    entryTime: at(14, 5),
    runningTools: [
      { toolId: 'tool-1', name: 'Drechselbank', startTime: at(14, 40) },
      { toolId: 'tool-2', name: null, startTime: at(15, 0) },
    ],
  };
  const withoutTools: CheckOutDialogViewModel = { entryTime: at(14, 5), runningTools: [] };

  let fixture: ComponentFixture<CheckOutDialogModalComponent>;
  let loader: HarnessLoader;

  beforeEach(async () => {
    // "now" is 15:28 on the day of the test data
    vi.useFakeTimers({ toFake: ['Date'], now: at(15, 28) });

    await TestBed.configureTestingModule({
      imports: [CheckOutDialogModalComponent],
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
          checkOut: {
            title: '{{name}} jetzt auschecken?',
            checkedOutAt: 'Ausgecheckt um {{time}}',
            inWorkshopSince: 'In der Werkstatt seit {{time}} · {{duration}}',
            durationHours: '{{hours}} h {{minutes}} min',
            durationMinutes: '{{minutes}} min',
            durationDays: { one: '{{days}} Tag {{hours}} h', other: '{{days}} Tage {{hours}} h' },
            runningTools: { since: 'seit {{time}}' },
            alreadyOut: { title: '{{name}} ist schon ausgecheckt' },
          },
        },
      },
    });
    translate.use('de');

    fixture = TestBed.createComponent(CheckOutDialogModalComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    fixture.componentRef.setInput('userName', 'Anna Becker');
  });

  afterEach(() => vi.useRealTimers());

  async function render(inputs: {
    isLoading?: boolean;
    hasLoadError?: boolean;
    viewModel: CheckOutDialogViewModel | null;
    state?: CheckOutDialogState;
  }): Promise<void> {
    fixture.componentRef.setInput('isLoading', inputs.isLoading ?? false);
    fixture.componentRef.setInput('hasLoadError', inputs.hasLoadError ?? false);
    fixture.componentRef.setInput('viewModel', inputs.viewModel);
    fixture.componentRef.setInput('state', inputs.state ?? 'confirm');
    await fixture.whenStable();
  }

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector);
  }

  function text(selector: string): string {
    return (query(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  function texts(selector: string): string[] {
    return [...fixture.nativeElement.querySelectorAll(selector)].map((element: HTMLElement) =>
      element.textContent!.replace(/\s+/g, ' ').trim(),
    );
  }

  async function buttons(): Promise<string[]> {
    return Promise.all((await loader.getAllHarnesses(MatButtonHarness)).map((button) => button.getText()));
  }

  const confirmButton = () => loader.getHarness(MatButtonHarness.with({ appearance: 'filled' }));

  it('should ask with the name and show the current visit – not the session start – without units', async () => {
    await render({ viewModel: withTools });

    expect(text('h2')).toBe('Anna Becker jetzt auschecken?');
    expect(text('.message')).toBe('users.dialogs.checkOut.message');
    expect(text('.time')).toBe('Ausgecheckt um 15:28');
    expect(text('.visit')).toBe('In der Werkstatt seit 14:05 · 1 h 23 min');
    expect(text('.afterwards')).toBe('users.dialogs.checkOut.afterwards');
    expect(await buttons()).toEqual(['shared.actions.cancel', 'users.dialogs.checkOut.confirm']);
  });

  it.each([
    [new Date(2026, 10, 8, 15, 29), 'In der Werkstatt seit 08.11.26, 15:29 · 23 h 59 min'],
    [new Date(2026, 10, 8, 15, 28), 'In der Werkstatt seit 08.11.26, 15:28 · 1 Tag 0 h'],
    [new Date(2026, 10, 8, 14, 5), 'In der Werkstatt seit 08.11.26, 14:05 · 1 Tag 1 h'],
    [new Date(2026, 10, 1, 13, 15), 'In der Werkstatt seit 01.11.26, 13:15 · 8 Tage 2 h'],
  ])('should show a visit from 24 h on in days – a forgotten check-out (entry %s)', async (entryTime, visit) => {
    await render({ viewModel: { entryTime, runningTools: [] } });

    expect(text('.visit')).toBe(visit);
  });

  it('should show a visit shorter than an hour in minutes', async () => {
    await render({ viewModel: { entryTime: at(15, 5), runningTools: [] } });

    expect(text('.visit')).toBe('In der Werkstatt seit 15:05 · 23 min');
  });

  it('should warn about the tools that end with the check-out (WU-5), a deleted one with a dash', async () => {
    await render({ viewModel: withTools });

    expect(text('.running-tools-title')).toBe('warning users.dialogs.checkOut.runningTools.title.other');
    expect(texts('.running-tools li')).toEqual(['Drechselbank · seit 14:40', '– · seit 15:00']);
    expect(text('.running-tools-hint')).toBe('users.dialogs.checkOut.runningTools.hint');
  });

  it('should name a single running tool in the singular', async () => {
    await render({ viewModel: { ...withTools, runningTools: [withTools.runningTools[0]] } });

    expect(text('.running-tools-title')).toBe('warning users.dialogs.checkOut.runningTools.title.one');
  });

  it('should leave the warning out without a running tool', async () => {
    await render({ viewModel: withoutTools });

    expect(query('.running-tools')).toBeNull();
  });

  it('should focus "Abbrechen" – an accidental Enter must not stop a machine', async () => {
    await render({ viewModel: withTools });

    expect(query('[cdkFocusInitial]')?.textContent?.trim()).toBe('shared.actions.cancel');
  });

  it.each(['saving', 'checkedOut'] as const)(
    'should show the spinner and disable the button while %s',
    async (state) => {
      await render({ viewModel: withTools, state });

      const confirm = await confirmButton();
      expect(await confirm.isDisabled()).toBe(true);
      expect(await confirm.getText()).toBe('users.dialogs.checkOut.saving');
      expect(query('.button-spinner')).not.toBeNull();
    },
  );

  it('should explain "already out" without the warning and the footnote, and offer only "Schließen"', async () => {
    await render({ viewModel: withTools, state: 'alreadyOut' });

    expect(text('.notice.already-out')).toBe(
      'info Anna Becker ist schon ausgecheckt users.dialogs.checkOut.alreadyOut.message',
    );
    expect(query('.running-tools')).toBeNull();
    expect(query('.afterwards')).toBeNull();
    expect(await buttons()).toEqual(['shared.actions.close']);
  });

  it('should explain "already out" without the visit when there is no running visit any more', async () => {
    await render({ viewModel: null, state: 'alreadyOut' });

    expect(query('.time-box')).toBeNull();
    expect(query('.notice.already-out')).not.toBeNull();
    expect(await buttons()).toEqual(['shared.actions.close']);
  });

  it('should explain a failure without the footnote and offer to try again', async () => {
    await render({ viewModel: withTools, state: 'failed' });

    expect(query('.notice.failed')).not.toBeNull();
    expect(query('.afterwards')).toBeNull();
    const confirm = await confirmButton();
    expect(await confirm.getText()).toBe('users.dialogs.checkOut.retry');
    expect(await confirm.isDisabled()).toBe(false);
  });

  it('should show a spinner while loading and disable the check-out', async () => {
    await render({ isLoading: true, viewModel: null });

    expect(query('.loading mat-spinner')).not.toBeNull();
    expect(query('.time-box')).toBeNull();
    expect(await (await confirmButton()).isDisabled()).toBe(true);
  });

  it('should show the load error and disable the check-out', async () => {
    await render({ hasLoadError: true, viewModel: null });

    expect(text('.load-error')).toBe('shared.errors.loadFailed');
    expect(await (await confirmButton()).isDisabled()).toBe(true);
  });

  it('should move the focus to "Schließen" when the person is already out', async () => {
    await render({ viewModel: withTools, state: 'saving' });

    await render({ viewModel: withTools, state: 'alreadyOut' });

    expect(document.activeElement?.textContent?.trim()).toBe('shared.actions.close');
  });

  it('should move the focus to "Erneut versuchen" after a failure', async () => {
    await render({ viewModel: withTools, state: 'saving' });

    await render({ viewModel: withTools, state: 'failed' });

    expect(document.activeElement?.textContent?.trim()).toBe('users.dialogs.checkOut.retry');
  });

  it('should emit confirmed and cancelled', async () => {
    await render({ viewModel: withTools });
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
