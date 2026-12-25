import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it } from 'vitest';

import { WifiRelayType } from '../../../shared/models/wifi-relay-type';
import { WifiRelayCommandsComponent } from './wifi-relay-commands.component';

describe('WifiRelayCommandsComponent', () => {
  let fixture: ComponentFixture<WifiRelayCommandsComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [WifiRelayCommandsComponent],
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    });
    fixture = TestBed.createComponent(WifiRelayCommandsComponent);
  });

  async function show(type: WifiRelayType, ipAddress: string): Promise<void> {
    fixture.componentRef.setInput('type', type);
    fixture.componentRef.setInput('ipAddress', ipAddress);
    await fixture.whenStable();
  }

  function text(selector: string): string | undefined {
    return fixture.nativeElement.querySelector(selector)?.textContent?.trim();
  }

  it('should show the URLs to switch the relay on and off', async () => {
    await show(WifiRelayType.Shelly1Gen3, '192.168.10.42');

    expect(text('.on')).toBe('http://192.168.10.42/rpc/Switch.Set?id=0&on=true');
    expect(text('.off')).toBe('http://192.168.10.42/rpc/Switch.Set?id=0&on=false');
    expect(text('code')).toContain('wifiRelays.shared.commands.on:');
    expect(text('code')).toContain('wifiRelays.shared.commands.off:');
  });

  it('should follow the type', async () => {
    await show(WifiRelayType.Shelly1Gen3, '192.168.10.42');

    await show(WifiRelayType.Shelly2, '192.168.10.42');

    expect(text('.on')).toBe('http://192.168.10.42/relay/0?turn=on');
  });

  it('should show a placeholder while no IP address is typed', async () => {
    await show(WifiRelayType.Shelly1, '');

    expect(text('.on')).toBe('http://wifiRelays.shared.commands.ipAddressPlaceholder/relay/0?turn=on');
  });
});
