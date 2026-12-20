import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatButtonHarness } from '@angular/material/button/testing';

import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RfidReaderType } from '../../../shared/models/rfid-reader-type';
import {
  DeleteRfidReaderDialogModalComponent,
  DeleteRfidReaderDialogViewModel,
} from './delete-rfid-reader-dialog-modal.component';

describe('DeleteRfidReaderDialogModalComponent', () => {
  const allowed: DeleteRfidReaderDialogViewModel = {
    name: 'Schaltbox 07',
    type: RfidReaderType.SwitchBox,
    macAddress: '3C:71:BF:2A:91:02',
    assignedToolName: null,
  };
  const blocked: DeleteRfidReaderDialogViewModel = { ...allowed, assignedToolName: 'Bandsäge' };

  let fixture: ComponentFixture<DeleteRfidReaderDialogModalComponent>;
  let loader: HarnessLoader;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DeleteRfidReaderDialogModalComponent],
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    });
    fixture = TestBed.createComponent(DeleteRfidReaderDialogModalComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  async function render(viewModel: DeleteRfidReaderDialogViewModel): Promise<void> {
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
    it('should ask with the reader and what happens to it', async () => {
      await render(allowed);

      expect(text('h2')).toEqual(['rfidReaders.dialogs.deleteRfidReader.title']);
      expect(text('.rfid-reader-name')).toEqual(['Schaltbox 07 · rfidReaders.types.switch_box']);
      expect(text('.mac-address')).toEqual(['3C:71:BF:2A:91:02']);
      expect(text('p')).toEqual([
        'rfidReaders.dialogs.deleteRfidReader.message',
        'rfidReaders.dialogs.deleteRfidReader.reconnect',
      ]);
      expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
    });

    it('should show only the type for a reader without name and type – the title has the MAC address', async () => {
      await render({ ...allowed, name: null, type: null });

      expect(text('.rfid-reader-name')).toEqual(['rfidReaders.types.none']);
      expect(text('.mac-address')).toEqual(['3C:71:BF:2A:91:02']);
    });

    it('should emit confirmed on delete', async () => {
      const confirmed = vi.fn();
      fixture.componentInstance.confirmed.subscribe(confirmed);
      await render(allowed);

      await (await button('rfidReaders.dialogs.deleteRfidReader.confirm')).click();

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

  describe('blocked by an assigned tool', () => {
    it('should explain the assigned tool and offer it', async () => {
      await render(blocked);

      expect(text('h2')).toEqual(['rfidReaders.dialogs.deleteRfidReader.blocked.title']);
      expect(text('.rfid-reader-name')).toEqual(['Schaltbox 07 · rfidReaders.types.switch_box']);
      expect(text('[role="status"]')).toEqual([
        'lock rfidReaders.dialogs.deleteRfidReader.blocked.assignedTool rfidReaders.dialogs.deleteRfidReader.blocked.toolName rfidReaders.dialogs.deleteRfidReader.blocked.assignedToolEnd',
      ]);
      expect(
        await loader.getAllHarnesses(MatButtonHarness.with({ text: 'rfidReaders.dialogs.deleteRfidReader.confirm' })),
      ).toHaveLength(0);
    });

    it('should emit confirmed on the next step', async () => {
      const confirmed = vi.fn();
      fixture.componentInstance.confirmed.subscribe(confirmed);
      await render(blocked);

      await (await button('rfidReaders.dialogs.deleteRfidReader.blocked.confirm')).click();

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
