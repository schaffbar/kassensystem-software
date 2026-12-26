import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { LOCALE_ID, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { WifiRelayCommandsComponent } from '../wifi-relay-commands/wifi-relay-commands.component';
import { WifiRelaySettingsComponent, WifiRelaySettingsViewModel } from './wifi-relay-settings.component';

registerLocaleData(localeDe);

describe('WifiRelaySettingsComponent', () => {
  const settings: WifiRelaySettingsViewModel = {
    type: WifiRelayType.Shelly1Gen3,
    ipAddress: '192.168.10.41',
    socketName: 'relay-fraese',
    createdAt: new Date(2026, 11, 2, 9, 15),
  };

  let fixture: ComponentFixture<WifiRelaySettingsComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [WifiRelaySettingsComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: LOCALE_ID, useValue: 'de-DE' },
      ],
    });
    fixture = TestBed.createComponent(WifiRelaySettingsComponent);
    fixture.componentRef.setInput('wifiRelaySettings', settings);
    await fixture.whenStable();
  });

  function text(selector: string): string | undefined {
    return fixture.nativeElement.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('should show the settings of the relay', () => {
    expect(text('h2')).toBe('wifiRelays.pages.wifiRelayDetails.headers.settings');
    expect(text('.type')).toBe('wifiRelays.types.SHELLY_1_GEN3');
    expect(text('.ip-address')).toBe('192.168.10.41');
    expect(text('.socket-name')).toBe('relay-fraese');
    expect(text('.created-at')).toBe('02.12.2026');
  });

  it('should show a dash without a socket name', async () => {
    fixture.componentRef.setInput('wifiRelaySettings', { ...settings, socketName: null });
    await fixture.whenStable();

    expect(text('.socket-name')).toBe('–');
  });

  it('should show the commands and the state URL of the type for the address', () => {
    const commands: WifiRelayCommandsComponent = fixture.debugElement.query(
      By.directive(WifiRelayCommandsComponent),
    ).componentInstance;

    expect(text('.commands-label')).toBe('wifiRelays.pages.wifiRelayDetails.commands');
    expect(commands.type()).toBe(WifiRelayType.Shelly1Gen3);
    expect(commands.ipAddress()).toBe('192.168.10.41');
    expect(commands.withState()).toBe(true);
  });

  it('should ask for editing', () => {
    const editRequested = vi.fn();
    fixture.componentInstance.editRequested.subscribe(editRequested);

    fixture.nativeElement.querySelector('.card-header button').click();

    expect(editRequested).toHaveBeenCalledOnce();
  });
});
