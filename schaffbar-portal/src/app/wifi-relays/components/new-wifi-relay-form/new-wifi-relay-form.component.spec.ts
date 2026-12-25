import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';

import { provideTranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import {
  ExistingWifiRelayViewModel,
  NewWifiRelayDialogData,
  NewWifiRelayFormComponent,
} from './new-wifi-relay-form.component';

describe('NewWifiRelayFormComponent', () => {
  let fixture: ComponentFixture<NewWifiRelayFormComponent>;
  let loader: HarnessLoader;
  let dialogRef: { close: Mock };
  let existingWifiRelays: WritableSignal<ExistingWifiRelayViewModel[]>;

  beforeEach(async () => {
    dialogRef = { close: vi.fn() };
    existingWifiRelays = signal([{ id: 'relay-1', ipAddress: '192.168.10.31' }]);
    const data: NewWifiRelayDialogData = { existingWifiRelays };

    await TestBed.configureTestingModule({
      imports: [NewWifiRelayFormComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NewWifiRelayFormComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  function input(id: string): Promise<MatInputHarness> {
    return loader.getHarness(MatInputHarness.with({ selector: `#${id}` }));
  }

  function typeSelect(): Promise<MatSelectHarness> {
    return loader.getHarness(MatSelectHarness.with({ selector: '#type' }));
  }

  async function setValue(id: string, value: string): Promise<void> {
    await (await input(id)).setValue(value);
    await fixture.whenStable();
  }

  async function leave(id: string): Promise<void> {
    await (await input(id)).blur();
    await fixture.whenStable();
  }

  async function save(): Promise<void> {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  function text(selector: string): string | undefined {
    return fixture.nativeElement.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  async function errors(id: string): Promise<string[]> {
    return (await loader.getHarness(MatFormFieldHarness.with({ selector: `:has(#${id})` }))).getTextErrors();
  }

  it('should explain what the relay needs and name the action on the save button', () => {
    expect(text('schbar-form-dialog-header h2')).toBe('wifiRelays.dialogs.createWifiRelay.title');
    expect(text('schbar-form-dialog-header .subtitle')).toBe('wifiRelays.dialogs.createWifiRelay.subtitle');
    expect(text('button[type="submit"]')).toBe('wifiRelays.dialogs.createWifiRelay.confirm');
  });

  it('should start with a Shelly 1 Gen3 and empty fields', async () => {
    expect(await (await typeSelect()).getValueText()).toBe('wifiRelays.types.SHELLY_1_GEN3');
    expect(await (await input('ipAddress')).getValue()).toBe('');
    expect(await (await input('socketName')).getValue()).toBe('');
    expect(text('label[for="socketName"]')).toBe(
      'wifiRelays.shared.wifiRelayProperties.socketName wifiRelays.dialogs.wifiRelayForm.optional',
    );
  });

  it('should offer the three types in their order', async () => {
    const select = await typeSelect();
    await select.open();

    expect(await Promise.all((await select.getOptions()).map((option) => option.getText()))).toEqual([
      'wifiRelays.types.SHELLY_1',
      'wifiRelays.types.SHELLY_2',
      'wifiRelays.types.SHELLY_1_GEN3',
    ]);
  });

  it('should show the commands with a placeholder, then with the typed address and the chosen type', async () => {
    expect(text('.on')).toBe('http://wifiRelays.shared.commands.ipAddressPlaceholder/rpc/Switch.Set?id=0&on=true');

    await setValue('ipAddress', '192.168.10.42');
    await (await typeSelect()).clickOptions({ text: 'wifiRelays.types.SHELLY_1' });
    await fixture.whenStable();

    expect(text('.on')).toBe('http://192.168.10.42/relay/0?turn=on');
    expect(text('.off')).toBe('http://192.168.10.42/relay/0?turn=off');
  });

  it('should close with the create command', async () => {
    await (await typeSelect()).clickOptions({ text: 'wifiRelays.types.SHELLY_2' });
    await setValue('ipAddress', '192.168.10.42');
    await setValue('socketName', 'relay-laser');

    await save();

    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith({
      type: WifiRelayType.Shelly2,
      ipAddress: '192.168.10.42',
      socketName: 'relay-laser',
    });
  });

  it('should leave out an empty socket name', async () => {
    await setValue('ipAddress', '192.168.10.42');

    await save();

    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith({
      type: WifiRelayType.Shelly1Gen3,
      ipAddress: '192.168.10.42',
      socketName: undefined,
    });
  });

  it('should require the IP address and show the error on saving', async () => {
    await save();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(await errors('ipAddress')).toEqual(['shared.errors.required']);
  });

  it('should reject an IP address the backend does not accept', async () => {
    await setValue('ipAddress', '192.168.10.042');

    await save();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(await errors('ipAddress')).toEqual(['wifiRelays.dialogs.wifiRelayForm.errors.invalidIpAddress']);
  });

  it('should reject the IP address of another relay as soon as the field is left (WR-3)', async () => {
    await setValue('ipAddress', '192.168.10.31');
    await leave('ipAddress');

    expect(await errors('ipAddress')).toEqual(['shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED']);

    await save();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('should follow the list of relays while the dialog is open', async () => {
    await setValue('ipAddress', '192.168.10.42');
    await leave('ipAddress');
    expect(await errors('ipAddress')).toEqual([]);

    existingWifiRelays.set([...existingWifiRelays(), { id: 'relay-2', ipAddress: '192.168.10.42' }]);
    await fixture.whenStable();

    expect(await errors('ipAddress')).toEqual(['shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED']);
  });

  it('should close without a command on cancel', async () => {
    fixture.nativeElement.querySelector('mat-dialog-actions button[type="button"]').click();
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(undefined);
  });
});
