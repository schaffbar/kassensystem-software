import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatButtonHarness } from '@angular/material/button/testing';

import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import {
  SwitchOffWifiRelayDialogModalComponent,
  SwitchOffWifiRelayDialogState,
  SwitchOffWifiRelayDialogViewModel,
} from './switch-off-wifi-relay-dialog-modal.component';

describe('SwitchOffWifiRelayDialogModalComponent', () => {
  const viewModel: SwitchOffWifiRelayDialogViewModel = { type: WifiRelayType.Shelly1, ipAddress: '192.168.10.60' };
  const keys = 'wifiRelays.dialogs.switchOffWifiRelay';

  let fixture: ComponentFixture<SwitchOffWifiRelayDialogModalComponent>;
  let loader: HarnessLoader;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SwitchOffWifiRelayDialogModalComponent],
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(SwitchOffWifiRelayDialogModalComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  async function render(state: SwitchOffWifiRelayDialogState = 'confirm'): Promise<void> {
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

  it('should ask, name the relay by type and IP address and explain what switching off does', async () => {
    await render();

    expect(text('h2')).toBe(`${keys}.title`);
    expect(text('.wifi-relay mat-icon')).toBe('power_settings_new');
    expect(text('.wifi-relay-type')).toBe('wifiRelays.types.SHELLY_1');
    expect(text('.ip-address')).toBe('192.168.10.60');
    expect(fixture.nativeElement.querySelector('.ip-address').classList).toContain('mono');
    expect(text('.message')).toBe(`${keys}.effect${keys}.onlyRelay`);
    expect(fixture.nativeElement.querySelector('.notice')).toBeNull();
    expect(await buttons()).toEqual(['shared.actions.cancel', `${keys}.confirm`]);
  });

  it('should switch off with the navy button and focus "Abbrechen"', async () => {
    await render();

    expect(fixture.nativeElement.querySelector('.nav-button').textContent.trim()).toBe(`${keys}.confirm`);
    expect(fixture.nativeElement.querySelector('[cdkFocusInitial]').textContent.trim()).toBe('shared.actions.cancel');
  });

  it.each(['switchingOff', 'switchedOff'] as const)(
    'should show the spinner and disable both buttons while %s',
    async (state) => {
      await render(state);

      const confirm = await confirmButton();
      expect(await confirm.isDisabled()).toBe(true);
      expect(await confirm.getText()).toBe(`${keys}.switchingOff`);
      expect(await (await confirm.host()).getAttribute('aria-busy')).toBe('true');
      expect(fixture.nativeElement.querySelector('.button-spinner')).not.toBeNull();
      expect(await (await loader.getHarness(MatButtonHarness.with({ appearance: 'outlined' }))).isDisabled()).toBe(
        true,
      );
    },
  );

  it('should explain a relay that does not answer and offer to try again or close (WR-7)', async () => {
    await render('notSwitchedOff');

    expect(text('.notice.not-switched-off')).toBe(`error${keys}.noResponse.title${keys}.noResponse.message`);
    expect(fixture.nativeElement.querySelector('.notice').getAttribute('role')).toBe('alert');
    expect(await buttons()).toEqual(['shared.actions.close', `${keys}.retry`]);
    expect(await (await confirmButton()).isDisabled()).toBe(false);
  });

  it('should explain any other failure and offer to try again', async () => {
    await render('failed');

    expect(text('.notice.failed')).toBe(`error${keys}.failed.title${keys}.failed.message`);
    expect(await buttons()).toEqual(['shared.actions.close', `${keys}.retry`]);
  });

  it('should keep the focus in the dialog while switching off', async () => {
    await render();

    await render('switchingOff');

    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('mat-dialog-content'));
  });

  it.each(['notSwitchedOff', 'failed'] as const)('should move the focus to "Schließen" after %s', async (state) => {
    await render('switchingOff');

    await render(state);

    expect(document.activeElement?.textContent?.trim()).toBe('shared.actions.close');
  });

  it('should emit confirmed and cancelled', async () => {
    await render();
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
