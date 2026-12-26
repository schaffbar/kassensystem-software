import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatButtonHarness } from '@angular/material/button/testing';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import {
  DeleteWifiRelayDialogModalComponent,
  DeleteWifiRelayDialogState,
  DeleteWifiRelayDialogViewModel,
} from './delete-wifi-relay-dialog-modal.component';

describe('DeleteWifiRelayDialogModalComponent', () => {
  const viewModel: DeleteWifiRelayDialogViewModel = { type: WifiRelayType.Shelly1Gen3, ipAddress: '192.168.10.60' };
  const keys = 'wifiRelays.dialogs.deleteWifiRelay';

  let fixture: ComponentFixture<DeleteWifiRelayDialogModalComponent>;
  let loader: HarnessLoader;
  let confirmed: Mock;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteWifiRelayDialogModalComponent],
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('de', {
      wifiRelays: { dialogs: { deleteWifiRelay: { title: 'WLAN-Relais {{ipAddress}} löschen?' } } },
    });
    translate.use('de');

    fixture = TestBed.createComponent(DeleteWifiRelayDialogModalComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    confirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(confirmed);
  });

  async function render(state: DeleteWifiRelayDialogState = 'confirm'): Promise<void> {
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

  const button = (selector: string) => loader.getHarness(MatButtonHarness.with({ selector }));
  const confirmButton = () => button('.confirm-button');
  const forceButton = () => button('.force-button');
  const cancelButton = () => button('[cdkFocusInitial]');

  it('should ask with the IP address, name the relay and explain that it is switched off first', async () => {
    await render();

    expect(text('h2')).toBe('WLAN-Relais 192.168.10.60 löschen?');
    expect(text('.wifi-relay mat-icon')).toBe('wifi');
    expect(text('.wifi-relay-type')).toBe('wifiRelays.types.SHELLY_1_GEN3');
    expect(text('.ip-address')).toBe('192.168.10.60');
    expect(text('.message')).toBe(`${keys}.switchOffFirst${keys}.consequences`);
    expect(fixture.nativeElement.querySelector('.notice')).toBeNull();
    expect(await buttons()).toEqual(['shared.actions.cancel', `${keys}.confirm`]);
  });

  it('should delete with the red button, focus "Abbrechen" and switch off first', async () => {
    await render();

    expect(await (await confirmButton()).getAppearance()).toBe('filled');
    expect(fixture.nativeElement.querySelector('.confirm-button').classList).toContain('danger-button');
    expect(text('[cdkFocusInitial]')).toBe('shared.actions.cancel');

    await (await confirmButton()).click();

    expect(confirmed).toHaveBeenCalledExactlyOnceWith({ force: false });
  });

  it.each(['deleting', 'deleted'] as const)('should say that it switches off while %s', async (state) => {
    await render(state);

    const confirm = await confirmButton();
    expect(await confirm.isDisabled()).toBe(true);
    expect(await confirm.getText()).toBe(`${keys}.switchingOff`);
    expect(await (await confirm.host()).getAttribute('aria-busy')).toBe('true');
    expect(fixture.nativeElement.querySelector('.confirm-button .button-spinner')).not.toBeNull();
    expect(await (await cancelButton()).isDisabled()).toBe(true);
  });

  it('should keep the focus in the dialog while deleting', async () => {
    await render();

    await render('deleting');

    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('mat-dialog-content'));
  });

  describe('the relay does not answer (WR-8)', () => {
    beforeEach(async () => {
      await render('deleting');
      await render('notSwitchedOff');
    });

    it('should explain it and offer to try again or to delete anyway', async () => {
      expect(text('.notice.not-switched-off')).toBe(`error${keys}.noResponse.title${keys}.noResponse.message`);
      expect(fixture.nativeElement.querySelector('.notice').getAttribute('role')).toBe('alert');
      expect(await buttons()).toEqual(['shared.actions.cancel', `${keys}.force`, `${keys}.retry`]);
      expect(await (await forceButton()).getAppearance()).toBe('outlined');
      expect(fixture.nativeElement.querySelector('.force-button').classList).toContain('danger-button');
    });

    it('should move the focus to "Abbrechen"', () => {
      expect(document.activeElement?.textContent?.trim()).toBe('shared.actions.cancel');
    });

    it('should try again with switching off', async () => {
      await (await confirmButton()).click();

      expect(confirmed).toHaveBeenCalledExactlyOnceWith({ force: false });
    });

    it('should keep „Trotzdem löschen“ in place but disabled while trying again', async () => {
      await (await confirmButton()).click();
      await render('deleting');

      expect(await buttons()).toEqual(['shared.actions.cancel', `${keys}.force`, `${keys}.switchingOff`]);
      expect(await (await forceButton()).isDisabled()).toBe(true);
      expect(await (await cancelButton()).isDisabled()).toBe(true);
      expect(fixture.nativeElement.querySelector('.force-button .button-spinner')).toBeNull();
    });

    it('should delete anyway without „Wird ausgeschaltet …“, all buttons disabled', async () => {
      await (await forceButton()).click();
      expect(confirmed).toHaveBeenCalledExactlyOnceWith({ force: true });

      await render('deleting');

      expect(await buttons()).toEqual(['shared.actions.cancel', `${keys}.force`, `${keys}.retry`]);
      expect(await (await cancelButton()).isDisabled()).toBe(true);
      expect(await (await forceButton()).isDisabled()).toBe(true);
      expect(await (await (await forceButton()).host()).getAttribute('aria-busy')).toBe('true');
      expect(fixture.nativeElement.querySelector('.force-button .button-spinner')).not.toBeNull();
      expect(await (await confirmButton()).isDisabled()).toBe(true);
      expect(fixture.nativeElement.querySelector('.confirm-button .button-spinner')).toBeNull();
      expect(document.activeElement).toBe(fixture.nativeElement.querySelector('mat-dialog-content'));
    });
  });

  describe('any other failure', () => {
    it('should explain it and try again with switching off', async () => {
      await render('deleting');
      await render('failed');

      expect(text('.notice.failed')).toBe(`error${keys}.failed.title${keys}.failed.message`);
      expect(await buttons()).toEqual(['shared.actions.cancel', `${keys}.retry`]);
      expect(document.activeElement?.textContent?.trim()).toBe('shared.actions.cancel');

      await (await confirmButton()).click();

      expect(confirmed).toHaveBeenCalledExactlyOnceWith({ force: false });
    });

    it('should repeat a forced delete with force', async () => {
      await render('notSwitchedOff');
      await (await forceButton()).click();
      await render('deleting');
      await render('failed');
      confirmed.mockClear();

      await (await confirmButton()).click();

      expect(confirmed).toHaveBeenCalledExactlyOnceWith({ force: true });
    });
  });

  it('should emit cancelled', async () => {
    await render();
    const cancelled = vi.fn();
    fixture.componentInstance.cancelled.subscribe(cancelled);

    await (await cancelButton()).click();

    expect(cancelled).toHaveBeenCalledOnce();
    expect(confirmed).not.toHaveBeenCalled();
  });
});
