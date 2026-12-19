import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatDatepickerInputHarness } from '@angular/material/datepicker/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatSelectHarness } from '@angular/material/select/testing';

import { provideTranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { provideDateAdapter } from '../../../shared/date/provide-date-adapter';
import {
  CreateToolCertificationsDialogData,
  CreateToolCertificationsFormComponent,
} from './create-tool-certifications-form.component';

describe('CreateToolCertificationsFormComponent', () => {
  const lena = { id: 'user-1', firstName: 'Lena', lastName: 'Hoffmann', email: 'lena@example.org' };
  const paul = { id: 'user-2', firstName: 'Paul', lastName: 'Richter', email: 'paul@example.org' };
  const data: CreateToolCertificationsDialogData = {
    toolId: 'tool-1',
    toolName: 'Lasercutter',
    certifiers: [paul, lena],
    candidates: [
      { id: 'user-3', firstName: 'Sophie', lastName: 'Wagner', email: 'sophie.wagner@example.org' },
      { id: 'user-4', firstName: 'Tim', lastName: 'Schröder', email: 'tim@example.org' },
    ],
  };

  let fixture: ComponentFixture<CreateToolCertificationsFormComponent>;
  let loader: HarnessLoader;
  let dialogRef: { close: Mock };

  // today is 19.12.2026
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 19, 14, 5) }));

  afterEach(() => vi.useRealTimers());

  async function setUp(dialogData: CreateToolCertificationsDialogData): Promise<void> {
    dialogRef = { close: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [CreateToolCertificationsFormComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        provideDateAdapter(),
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateToolCertificationsFormComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  }

  function texts(selector: string): string[] {
    const elements: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll(selector);
    return Array.from(elements).map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  }

  function saveButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('mat-dialog-actions button[matButton="filled"]');
  }

  async function select(name: string): Promise<void> {
    await (await loader.getHarness(MatCheckboxHarness.with({ label: new RegExp(name) }))).check();
    await fixture.whenStable();
  }

  async function chooseCertifier(name: string): Promise<void> {
    const certifier = await loader.getHarness(MatSelectHarness);
    await certifier.open();
    await certifier.clickOptions({ text: name });
    await fixture.whenStable();
  }

  function certifiedOn(): Promise<MatDatepickerInputHarness> {
    return loader.getHarness(MatDatepickerInputHarness.with({ selector: '#certifiedOn' }));
  }

  async function typeCertifiedOn(value: string): Promise<void> {
    await (await certifiedOn()).setValue(value);
    await fixture.whenStable();
  }

  async function certifiedOnErrors(): Promise<string[]> {
    for (const field of await loader.getAllHarnesses(MatFormFieldHarness)) {
      const control = await field.getControl();
      if (control && (await (await control.host()).getAttribute('id')) === 'certifiedOn') return field.getTextErrors();
    }
    throw new Error('no field #certifiedOn');
  }

  async function save(): Promise<void> {
    saveButton().click();
    await fixture.whenStable();
  }

  describe('with instructors', () => {
    beforeEach(() => setUp(data));

    it('should offer the instructors and the people without certification, sorted by last name', async () => {
      const certifier = await loader.getHarness(MatSelectHarness);
      await certifier.open();
      expect(await Promise.all((await certifier.getOptions()).map((option) => option.getText()))).toEqual([
        'Lena Hoffmann',
        'Paul Richter',
      ]);
      expect(texts('.candidate-name')).toEqual(['Tim Schröder', 'Sophie Wagner']);
    });

    it('should search by name and e-mail address', async () => {
      const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="search"]');
      input.value = 'tim@';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(texts('.candidate-name')).toEqual(['Tim Schröder']);
    });

    it('should show the picked people above the list and remove them there', async () => {
      await select('Tim');
      await select('Sophie');
      expect(texts('.selected-person-name')).toEqual(['Tim Schröder', 'Sophie Wagner']);

      fixture.nativeElement.querySelector('.selected-person button').click();
      await fixture.whenStable();

      expect(texts('.selected-person-name')).toEqual(['Sophie Wagner']);
    });

    it('should save only with an instructor and at least one person', async () => {
      expect(saveButton().disabled).toBe(true);

      await select('Sophie');
      expect(saveButton().disabled).toBe(true);

      await chooseCertifier('Lena Hoffmann');
      expect(saveButton().disabled).toBe(false);
      expect(saveButton().textContent?.trim()).toBe('tools.dialogs.createCertifications.confirmOne');

      await save();

      expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith({
        userIds: ['user-3'],
        toolId: 'tool-1',
        certifiedBy: 'user-1',
        certifiedOn: new Date(2026, 11, 19),
      });
    });

    it('should start with today and say so', async () => {
      expect(await (await certifiedOn()).getValue()).toBe('19.12.2026');
      expect(texts('mat-hint')).toContain('tools.dialogs.createCertifications.certifiedOnHint');
    });

    it('should offer the days from 01.01.2025 up to today in the datepicker', async () => {
      expect(await (await certifiedOn()).getMin()).toBe('2025-01-01');
      expect(await (await certifiedOn()).getMax()).toBe('2026-12-19');
    });

    it('should save the chosen day', async () => {
      await select('Sophie');
      await chooseCertifier('Lena Hoffmann');
      await typeCertifiedOn('11.12.2026');

      await save();

      expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ certifiedOn: new Date(2026, 11, 11) }),
      );
    });

    it.each([
      ['a day in the future', '20.12.2026', 'tools.dialogs.createCertifications.errors.certifiedOnInFuture'],
      ['a two-digit year', '12.10.26', 'tools.dialogs.createCertifications.errors.certifiedOnTooEarly'],
      ['a day before 01.01.2025', '31.12.2024', 'tools.dialogs.createCertifications.errors.certifiedOnTooEarly'],
      ['an emptied field', '', 'shared.errors.required'],
    ])('should not save %s', async (_, value, error) => {
      await select('Sophie');
      await chooseCertifier('Lena Hoffmann');
      await typeCertifiedOn(value);

      await save();

      expect(await certifiedOnErrors()).toEqual([error]);
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('should only filter when Enter is pressed in the search', async () => {
      await select('Sophie');
      await chooseCertifier('Lena Hoffmann');
      const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="search"]');
      const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });

      input.dispatchEvent(enter);

      expect(enter.defaultPrevented).toBe(true);
    });
  });

  it('should preselect the only instructor', async () => {
    await setUp({ ...data, certifiers: [lena] });
    await select('Sophie');

    await save();

    expect(dialogRef.close).toHaveBeenCalledWith(expect.objectContaining({ certifiedBy: 'user-1' }));
  });

  it('should explain that an instructor is needed first', async () => {
    await setUp({ ...data, certifiers: [] });

    expect(texts('.no-certifiers')).toEqual(['info tools.dialogs.createCertifications.noCertifiers']);
    expect(fixture.nativeElement.querySelector('mat-select')).toBeNull();
    expect(fixture.nativeElement.querySelector('#certifiedOn')).toBeNull();
  });
});
