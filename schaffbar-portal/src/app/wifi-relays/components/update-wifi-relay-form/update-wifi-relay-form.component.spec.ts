import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection, signal } from '@angular/core';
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
  UpdateWifiRelayDialogData,
  UpdateWifiRelayFormComponent,
  UpdateWifiRelayViewModel,
} from './update-wifi-relay-form.component';

describe('UpdateWifiRelayFormComponent', () => {
  const wifiRelay: UpdateWifiRelayViewModel = {
    id: 'relay-1',
    type: WifiRelayType.Shelly1Gen3,
    ipAddress: '192.168.10.42',
    socketName: 'relay-laser',
  };

  let fixture: ComponentFixture<UpdateWifiRelayFormComponent>;
  let loader: HarnessLoader;
  let dialogRef: { close: Mock };

  async function setUp(data: UpdateWifiRelayViewModel): Promise<void> {
    dialogRef = { close: vi.fn() };
    const dialogData: UpdateWifiRelayDialogData = {
      wifiRelay: data,
      existingWifiRelays: signal<ExistingWifiRelayViewModel[]>([
        { id: 'relay-1', ipAddress: data.ipAddress },
        { id: 'relay-2', ipAddress: '192.168.10.31' },
      ]),
    };

    await TestBed.configureTestingModule({
      imports: [UpdateWifiRelayFormComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UpdateWifiRelayFormComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  }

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

  async function save(): Promise<void> {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  function text(selector: string): string | undefined {
    return fixture.nativeElement.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function saveButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button[type="submit"]');
  }

  async function errors(id: string): Promise<string[]> {
    return (await loader.getHarness(MatFormFieldHarness.with({ selector: `:has(#${id})` }))).getTextErrors();
  }

  describe('relay with socket name', () => {
    beforeEach(() => setUp(wifiRelay));

    it('should name the saved relay in the header', () => {
      expect(text('schbar-form-dialog-header h2')).toBe('wifiRelays.dialogs.updateWifiRelay.title');
      expect(text('schbar-form-dialog-header .subtitle')).toBe('192.168.10.42 · wifiRelays.types.SHELLY_1_GEN3');
    });

    it('should fill the form with the saved values and show their commands', async () => {
      expect(await (await typeSelect()).getValueText()).toBe('wifiRelays.types.SHELLY_1_GEN3');
      expect(await (await input('ipAddress')).getValue()).toBe('192.168.10.42');
      expect(await (await input('socketName')).getValue()).toBe('relay-laser');
      expect(text('.on')).toBe('http://192.168.10.42/rpc/Switch.Set?id=0&on=true');
    });

    it('should enable saving only after a change and count the changes', async () => {
      expect(text('.changes')).toBe('shared.dialogs.unsavedChanges.none');
      expect(saveButton().disabled).toBe(true);
      expect(saveButton().textContent?.trim()).toBe('shared.actions.saveChanges');

      await setValue('socketName', 'relay-07');
      expect(text('.changes')).toBe('shared.dialogs.unsavedChanges.one');
      expect(saveButton().disabled).toBe(false);

      await (await typeSelect()).clickOptions({ text: 'wifiRelays.types.SHELLY_1' });
      await fixture.whenStable();
      expect(text('.changes')).toBe('shared.dialogs.unsavedChanges.other');
    });

    it('should not save without a change', async () => {
      await save();

      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('should let the commands follow the fields as typed', async () => {
      await setValue('ipAddress', '192.168.10.44');
      await (await typeSelect()).clickOptions({ text: 'wifiRelays.types.SHELLY_2' });
      await fixture.whenStable();

      expect(text('.off')).toBe('http://192.168.10.44/relay/0?turn=off');
      // the header keeps the saved relay
      expect(text('schbar-form-dialog-header .subtitle')).toBe('192.168.10.42 · wifiRelays.types.SHELLY_1_GEN3');
    });

    it('should close with the update command', async () => {
      await (await typeSelect()).clickOptions({ text: 'wifiRelays.types.SHELLY_1' });
      await setValue('ipAddress', '192.168.10.44');
      await setValue('socketName', 'relay-07');

      await save();

      expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith({
        wifiRelayId: 'relay-1',
        type: WifiRelayType.Shelly1,
        ipAddress: '192.168.10.44',
        socketName: 'relay-07',
      });
    });

    it('should keep its own IP address and leave out a cleared socket name', async () => {
      await setValue('socketName', '');

      await save();

      expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith({
        wifiRelayId: 'relay-1',
        type: WifiRelayType.Shelly1Gen3,
        ipAddress: '192.168.10.42',
        socketName: undefined,
      });
    });

    it('should reject the IP address of another relay (WR-3)', async () => {
      await setValue('ipAddress', '192.168.10.31');

      await save();

      expect(dialogRef.close).not.toHaveBeenCalled();
      expect(await errors('ipAddress')).toEqual(['shared.errors.WIFI_RELAY_IP_ADDRESS_ALREADY_USED']);
    });

    it('should reject an IP address the backend does not accept and a cleared one', async () => {
      await setValue('ipAddress', '192.168.10.256');
      await save();
      expect(await errors('ipAddress')).toEqual(['wifiRelays.dialogs.wifiRelayForm.errors.invalidIpAddress']);

      await setValue('ipAddress', '');
      await save();
      expect(await errors('ipAddress')).toEqual(['shared.errors.required']);
      expect(dialogRef.close).not.toHaveBeenCalled();
    });
  });

  describe('relay without socket name', () => {
    beforeEach(() => setUp({ ...wifiRelay, socketName: null }));

    it('should start with an empty socket name and send none without a change to it', async () => {
      expect(await (await input('socketName')).getValue()).toBe('');

      await setValue('ipAddress', '192.168.10.43');
      await save();

      expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith({
        wifiRelayId: 'relay-1',
        type: WifiRelayType.Shelly1Gen3,
        ipAddress: '192.168.10.43',
        socketName: undefined,
      });
    });
  });
});
