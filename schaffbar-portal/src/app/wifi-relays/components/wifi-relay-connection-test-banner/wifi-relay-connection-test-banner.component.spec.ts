import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { LOCALE_ID, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  WifiRelayConnectionTestBannerComponent,
  WifiRelayConnectionTestBannerViewModel,
} from './wifi-relay-connection-test-banner.component';

registerLocaleData(localeDe);

describe('WifiRelayConnectionTestBannerComponent', () => {
  const testedAt = new Date(2026, 11, 26, 15, 42);

  let fixture: ComponentFixture<WifiRelayConnectionTestBannerComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [WifiRelayConnectionTestBannerComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: LOCALE_ID, useValue: 'de-DE' },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('de', {
      wifiRelays: {
        pages: {
          wifiRelayDetails: {
            connectionTest: {
              online: { message: '· antwortet in {{ms}} ms · getestet um {{time}}' },
              offline: { title: 'Antwortet nicht · getestet um {{time}}' },
            },
          },
        },
      },
    });
    translate.use('de');
    fixture = TestBed.createComponent(WifiRelayConnectionTestBannerComponent);
  });

  async function show(banner: WifiRelayConnectionTestBannerViewModel): Promise<void> {
    fixture.componentRef.setInput('wifiRelayConnectionTestBanner', banner);
    await fixture.whenStable();
  }

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector);
  }

  function text(selector: string): string | undefined {
    return query(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('should say that the test runs and does not switch the relay', async () => {
    await show({ result: 'testing' });

    expect(query('.banner.testing')?.getAttribute('role')).toBe('status');
    expect(query('.testing mat-spinner')).not.toBeNull();
    expect(text('.testing strong')).toBe('wifiRelays.pages.wifiRelayDetails.connectionTest.testing.title');
    expect(text('.testing')).toContain('wifiRelays.pages.wifiRelayDetails.connectionTest.testing.message');
  });

  it('should show an answer with its response time and time', async () => {
    await show({ result: 'online', responseTimeInMillis: 38, testedAt });

    expect(query('.banner.online')?.getAttribute('role')).toBe('status');
    expect(text('.online mat-icon')).toBe('check');
    expect(text('.online strong')).toBe('wifiRelays.pages.wifiRelayDetails.connectionTest.online.title');
    expect(text('.online')).toContain('· antwortet in 38 ms · getestet um 15:42');
  });

  it('should show a response time of 0 ms', async () => {
    await show({ result: 'online', responseTimeInMillis: 0, testedAt });

    expect(text('.online')).toContain('antwortet in 0 ms');
  });

  it('should show what to check when the relay does not answer', async () => {
    await show({ result: 'offline', testedAt, ipAddress: '172.28.10.12' });

    expect(query('.banner.offline')?.getAttribute('role')).toBe('alert');
    expect(text('.offline h2')).toBe('Antwortet nicht · getestet um 15:42');
    const steps = [...fixture.nativeElement.querySelectorAll('.offline li')].map((step: Element) =>
      step.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(steps).toEqual([
      'wifiRelays.pages.wifiRelayDetails.connectionTest.offline.checkPower',
      'wifiRelays.pages.wifiRelayDetails.connectionTest.offline.checkIpAddress.before 172.28.10.12 wifiRelays.pages.wifiRelayDetails.connectionTest.offline.checkIpAddress.after',
      'wifiRelays.pages.wifiRelayDetails.connectionTest.offline.checkWifi',
    ]);
    expect(text('.offline li .mono')).toBe('172.28.10.12');
  });

  it('should ask for another test', async () => {
    await show({ result: 'offline', testedAt, ipAddress: '172.28.10.12' });
    const connectionTestRequested = vi.fn();
    fixture.componentInstance.connectionTestRequested.subscribe(connectionTestRequested);

    query('.offline button')?.click();

    expect(text('.offline button')).toBe('refresh wifiRelays.pages.wifiRelayDetails.connectionTest.offline.retest');
    expect(connectionTestRequested).toHaveBeenCalledOnce();
  });
});
