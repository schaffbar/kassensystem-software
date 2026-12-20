import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatButtonHarness } from '@angular/material/button/testing';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';

import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DeleteUserDialogModalComponent, DeleteUserDialogViewModel } from './delete-user-dialog-modal.component';

describe('DeleteUserDialogModalComponent', () => {
  const allowed: DeleteUserDialogViewModel = { userName: 'Tim Schröder', hasRfidTag: true, hasOpenSession: false };
  const blocked: DeleteUserDialogViewModel = { userName: 'Tim Schröder', hasRfidTag: true, hasOpenSession: true };

  let fixture: ComponentFixture<DeleteUserDialogModalComponent>;
  let loader: HarnessLoader;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DeleteUserDialogModalComponent],
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    });
    fixture = TestBed.createComponent(DeleteUserDialogModalComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  async function render(viewModel: DeleteUserDialogViewModel): Promise<void> {
    fixture.componentRef.setInput('viewModel', viewModel);
    await fixture.whenStable();
  }

  function text(selector: string): string[] {
    return [...fixture.nativeElement.querySelectorAll(selector)].map((element: HTMLElement) =>
      element.textContent!.replace(/\s+/g, ' ').trim(),
    );
  }

  const button = (label: string) => loader.getHarness(MatButtonHarness.with({ text: label }));

  describe('allowed', () => {
    it('should ask with the consequences and the tag line', async () => {
      await render(allowed);

      expect(fixture.nativeElement.querySelector('schbar-dialog-icon').classList).toContain('tone-danger');
      expect(text('h2')).toEqual(['users.dialogs.deleteUser.title']);
      expect(text('li')).toEqual([
        'users.dialogs.deleteUser.consequences.contact',
        'users.dialogs.deleteUser.consequences.certifications',
        'users.dialogs.deleteUser.consequences.rfidTag',
      ]);
      expect(text('p')).toEqual(['users.dialogs.deleteUser.message', 'users.dialogs.deleteUser.kept']);
      expect(await (await button('shared.actions.cancel')).getText()).toBe('shared.actions.cancel');
    });

    it('should leave out the tag line for a person without a tag', async () => {
      await render({ ...allowed, hasRfidTag: false });

      expect(text('li')).toEqual([
        'users.dialogs.deleteUser.consequences.contact',
        'users.dialogs.deleteUser.consequences.certifications',
      ]);
    });

    it('should disable delete until the box is ticked', async () => {
      await render(allowed);
      const checkbox = await loader.getHarness(MatCheckboxHarness);

      expect(await checkbox.isChecked()).toBe(false);
      expect(await (await button('users.dialogs.deleteUser.confirm')).isDisabled()).toBe(true);

      await checkbox.check();

      expect(await (await button('users.dialogs.deleteUser.confirm')).isDisabled()).toBe(false);
    });

    it('should emit confirmed on delete after the box is ticked', async () => {
      const confirmed = vi.fn();
      fixture.componentInstance.confirmed.subscribe(confirmed);
      await render(allowed);

      await (await loader.getHarness(MatCheckboxHarness)).check();
      await (await button('users.dialogs.deleteUser.confirm')).click();

      expect(confirmed).toHaveBeenCalledOnce();
    });

    it('should emit cancelled on cancel', async () => {
      const cancelled = vi.fn();
      fixture.componentInstance.cancelled.subscribe(cancelled);
      await render(allowed);

      await (await button('shared.actions.cancel')).click();

      expect(cancelled).toHaveBeenCalledOnce();
    });
  });

  describe('blocked by an open session', () => {
    it('should explain why and offer the open session', async () => {
      await render(blocked);

      expect(fixture.nativeElement.querySelector('schbar-dialog-icon').classList).toContain('tone-warn');
      expect(text('h2')).toEqual(['users.dialogs.deleteUser.blocked.title']);
      expect(text('p')).toEqual(['Tim Schröder users.dialogs.deleteUser.blocked.message']);
      expect(text('strong')).toEqual(['Tim Schröder']);
      expect(await loader.getAllHarnesses(MatCheckboxHarness)).toHaveLength(0);
      expect(await (await button('users.dialogs.deleteUser.blocked.confirm')).isDisabled()).toBe(false);
    });

    it('should emit confirmed on the next step', async () => {
      const confirmed = vi.fn();
      fixture.componentInstance.confirmed.subscribe(confirmed);
      await render(blocked);

      await (await button('users.dialogs.deleteUser.blocked.confirm')).click();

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
