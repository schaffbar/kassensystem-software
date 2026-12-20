import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatButtonHarness } from '@angular/material/button/testing';
import { MatInputHarness } from '@angular/material/input/testing';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DeleteToolDialogModalComponent, DeleteToolDialogViewModel } from './delete-tool-dialog-modal.component';

describe('DeleteToolDialogModalComponent', () => {
  const allowed: DeleteToolDialogViewModel = {
    toolName: 'Formatkreissäge',
    hasRfidReader: true,
    hasWlanRelais: true,
    usedBy: null,
  };
  const blocked: DeleteToolDialogViewModel = { ...allowed, usedBy: 'Anna Becker' };

  let fixture: ComponentFixture<DeleteToolDialogModalComponent>;
  let loader: HarnessLoader;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DeleteToolDialogModalComponent],
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('de', {
      tools: {
        dialogs: {
          deleteTool: {
            consequences: { certifications: { one: '1 Einweisung', other: '{{count}} Einweisungen' } },
          },
        },
      },
    });
    translate.use('de');

    fixture = TestBed.createComponent(DeleteToolDialogModalComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  async function render(
    viewModel: DeleteToolDialogViewModel,
    state: { certificationsCount?: number | null; isLoading?: boolean; hasLoadError?: boolean } = {},
  ): Promise<void> {
    fixture.componentRef.setInput('viewModel', viewModel);
    fixture.componentRef.setInput('certificationsCount', state.certificationsCount ?? null);
    fixture.componentRef.setInput('isLoading', state.isLoading ?? false);
    fixture.componentRef.setInput('hasLoadError', state.hasLoadError ?? false);
    await fixture.whenStable();
  }

  function text(selector: string): string[] {
    return [...fixture.nativeElement.querySelectorAll(selector)].map((element: HTMLElement) =>
      element.textContent!.replace(/\s+/g, ' ').trim(),
    );
  }

  const button = (label: string) => loader.getHarness(MatButtonHarness.with({ text: label }));
  const deleteButton = () => button('tools.dialogs.deleteTool.confirm');

  async function typeName(name: string): Promise<void> {
    await (await loader.getHarness(MatInputHarness.with({ selector: '#delete-tool-name' }))).setValue(name);
    await fixture.whenStable();
  }

  describe('allowed', () => {
    it('should ask with the consequences of the tool', async () => {
      await render(allowed, { certificationsCount: 31 });

      expect(fixture.nativeElement.querySelector('schbar-dialog-icon').classList).toContain('tone-danger');
      expect(text('h2')).toEqual(['tools.dialogs.deleteTool.title']);
      expect(text('li')).toEqual([
        '31 Einweisungen tools.dialogs.deleteTool.consequences.instructors',
        'tools.dialogs.deleteTool.consequences.rfidReader',
        'tools.dialogs.deleteTool.consequences.wlanRelais',
      ]);
      expect(text('li strong')).toEqual(['31 Einweisungen']);
      expect(text('p')).toEqual(['tools.dialogs.deleteTool.message', 'tools.dialogs.deleteTool.kept']);
      expect(text('label')).toEqual(['tools.dialogs.deleteTool.typeName']);
    });

    it('should count a single certification in the singular', async () => {
      await render(allowed, { certificationsCount: 1 });

      expect(text('li strong')).toEqual(['1 Einweisung']);
    });

    it('should count no certification in the plural', async () => {
      await render(allowed, { certificationsCount: 0 });

      expect(text('li strong')).toEqual(['0 Einweisungen']);
    });

    it('should leave out the switch box line for a tool without one', async () => {
      await render({ ...allowed, hasRfidReader: false }, { certificationsCount: 2 });

      expect(text('li')).toEqual([
        '2 Einweisungen tools.dialogs.deleteTool.consequences.instructors',
        'tools.dialogs.deleteTool.consequences.wlanRelais',
      ]);
    });

    it('should leave out the relais line for a tool without one', async () => {
      await render({ ...allowed, hasWlanRelais: false }, { certificationsCount: 2 });

      expect(text('li')).toEqual([
        '2 Einweisungen tools.dialogs.deleteTool.consequences.instructors',
        'tools.dialogs.deleteTool.consequences.rfidReader',
      ]);
    });

    it('should show a spinner and disable delete while loading', async () => {
      await render(allowed, { isLoading: true });

      expect(fixture.nativeElement.querySelector('mat-spinner')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('#delete-tool-name')).toBeNull();
      expect(await (await deleteButton()).isDisabled()).toBe(true);
    });

    it('should show the load error and disable delete', async () => {
      await render(allowed, { hasLoadError: true });

      expect(text('.load-error')).toEqual(['shared.errors.loadFailed']);
      expect(fixture.nativeElement.querySelector('#delete-tool-name')).toBeNull();
      expect(await (await deleteButton()).isDisabled()).toBe(true);
    });

    it('should disable delete until the name is typed', async () => {
      await render(allowed, { certificationsCount: 3 });

      expect(await (await deleteButton()).isDisabled()).toBe(true);

      await typeName('Formatkreis');

      expect(await (await deleteButton()).isDisabled()).toBe(true);
    });

    it('should enable delete for the typed name, trimmed and ignoring case', async () => {
      await render(allowed, { certificationsCount: 3 });

      await typeName('  formatKREISSÄGE ');

      expect(await (await deleteButton()).isDisabled()).toBe(false);
    });

    it('should emit confirmed on delete after the name is typed', async () => {
      const confirmed = vi.fn();
      fixture.componentInstance.confirmed.subscribe(confirmed);
      await render(allowed, { certificationsCount: 3 });

      await typeName('Formatkreissäge');
      await (await deleteButton()).click();

      expect(confirmed).toHaveBeenCalledOnce();
    });

    it('should emit cancelled on cancel', async () => {
      const cancelled = vi.fn();
      fixture.componentInstance.cancelled.subscribe(cancelled);
      await render(allowed, { certificationsCount: 3 });

      await (await button('shared.actions.cancel')).click();

      expect(cancelled).toHaveBeenCalledOnce();
    });
  });

  describe('blocked while the tool runs', () => {
    it('should explain who uses the tool and offer their session', async () => {
      await render(blocked);

      expect(fixture.nativeElement.querySelector('schbar-dialog-icon').classList).toContain('tone-info');
      expect(text('h2')).toEqual(['tools.dialogs.deleteTool.blocked.title']);
      expect(text('p')).toEqual([
        'Formatkreissäge tools.dialogs.deleteTool.blocked.inUse Anna Becker tools.dialogs.deleteTool.blocked.inUseEnd',
        'tools.dialogs.deleteTool.blocked.message',
      ]);
      expect(text('strong')).toEqual(['Formatkreissäge', 'Anna Becker']);
      expect(fixture.nativeElement.querySelector('#delete-tool-name')).toBeNull();
    });

    it('should emit confirmed on the next step', async () => {
      const confirmed = vi.fn();
      fixture.componentInstance.confirmed.subscribe(confirmed);
      await render(blocked);

      await (await button('tools.dialogs.deleteTool.blocked.confirm')).click();

      expect(confirmed).toHaveBeenCalledOnce();
    });

    it('should emit cancelled on close', async () => {
      const cancelled = vi.fn();
      fixture.componentInstance.cancelled.subscribe(cancelled);
      await render(blocked);

      await (await button('shared.actions.close')).click();

      expect(cancelled).toHaveBeenCalledOnce();
    });
  });
});
