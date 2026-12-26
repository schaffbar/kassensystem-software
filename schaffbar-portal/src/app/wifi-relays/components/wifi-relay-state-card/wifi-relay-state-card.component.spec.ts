import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { LOCALE_ID, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WifiRelayState } from '../../../shared/models/wifi-relay-state';
import { WifiRelayStateCardComponent, WifiRelayStateCardViewModel } from './wifi-relay-state-card.component';

registerLocaleData(localeDe);

describe('WifiRelayStateCardComponent', () => {
  const on: WifiRelayStateCardViewModel = {
    state: WifiRelayState.On,
    askedAt: new Date(2026, 11, 26, 15, 40),
    output: 'relay',
    isQuerying: false,
    hasLoadError: false,
    showsUnknownHint: false,
    showsSwitchOff: false,
  };

  let fixture: ComponentFixture<WifiRelayStateCardComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [WifiRelayStateCardComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: LOCALE_ID, useValue: 'de-DE' },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('de', {
      wifiRelays: { pages: { wifiRelayDetails: { state: { askedAt: 'Live abgefragt um {{time}}' } } } },
    });
    translate.use('de');
    fixture = TestBed.createComponent(WifiRelayStateCardComponent);
  });

  async function show(card: WifiRelayStateCardViewModel): Promise<void> {
    fixture.componentRef.setInput('wifiRelayStateCard', card);
    await fixture.whenStable();
  }

  function query<T extends HTMLElement = HTMLElement>(selector: string): T | null {
    return fixture.nativeElement.querySelector(selector);
  }

  function text(selector: string): string | undefined {
    return query(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('should show the state with the time it was asked', async () => {
    await show(on);

    expect(text('h2')).toBe('wifiRelays.pages.wifiRelayDetails.state.title');
    expect(text('.asked-at')).toBe('Live abgefragt um 15:40');
    expect(text('.tile-label')).toBe('wifiRelays.pages.wifiRelayDetails.state.relay');
    expect(text('.tile-icon')).toBe('power_settings_new');
    expect(query('.tile')?.classList).toContain('tone-on');
    expect(text('.tile-value')).toBe('wifiRelays.pages.wifiRelayDetails.state.states.ON');
    expect(text('.tile-detail')).toBe('wifiRelays.pages.wifiRelayDetails.state.details.relay.ON');
    expect(query('.unknown-hint')).toBeNull();
  });

  it.each([
    [WifiRelayState.Off, 'relay', 'tone-off', 'states.OFF', 'details.relay.OFF'],
    [WifiRelayState.On, 'switch', 'tone-on', 'states.ON', 'details.switch.ON'],
    [WifiRelayState.Off, 'switch', 'tone-off', 'states.OFF', 'details.switch.OFF'],
    [WifiRelayState.Unreachable, 'switch', 'tone-unreachable', 'states.UNREACHABLE', 'details.UNREACHABLE'],
  ] as const)('should show %s of a %s output', async (state, output, tone, value, detail) => {
    await show({ ...on, state, output });

    expect(query('.tile')?.classList).toContain(tone);
    expect(text('.tile-value')).toBe(`wifiRelays.pages.wifiRelayDetails.state.${value}`);
    expect(text('.tile-detail')).toBe(`wifiRelays.pages.wifiRelayDetails.state.${detail}`);
  });

  it('should explain a relay that does not answer when asked to', async () => {
    await show({ ...on, state: WifiRelayState.Unreachable, showsUnknownHint: true });

    expect(text('.unknown-hint')).toBe('wifiRelays.pages.wifiRelayDetails.state.unknownHint');
  });

  it('should say that it asks while the first query has no answer', async () => {
    await show({ ...on, state: null, askedAt: null, isQuerying: true });

    expect(query('.asked-at')).toBeNull();
    expect(query('.tile.querying mat-spinner')).not.toBeNull();
    expect(text('.tile-value')).toBe('wifiRelays.pages.wifiRelayDetails.state.querying');
    expect(query('.tile-detail')).toBeNull();
  });

  it('should keep the last state during a later query and only change the button', async () => {
    await show({ ...on, isQuerying: true });

    const button = query<HTMLButtonElement>('.card-header button');
    expect(button?.disabled).toBe(true);
    expect(button?.getAttribute('aria-busy')).toBe('true');
    expect(query('.card-header button mat-spinner')).not.toBeNull();
    expect(text('.card-header button')).toBe('wifiRelays.pages.wifiRelayDetails.state.querying');
    expect(text('.tile-value')).toBe('wifiRelays.pages.wifiRelayDetails.state.states.ON');
  });

  it('should show the load error instead of the tile and keep the button', async () => {
    await show({ ...on, state: null, askedAt: null, hasLoadError: true });

    expect(query('.tile')).toBeNull();
    expect(text('.load-error')).toBe('shared.errors.loadFailed');
    expect(query<HTMLButtonElement>('.card-header button')?.disabled).toBe(false);
  });

  it('should ask for a new query', async () => {
    await show(on);
    const stateQueryRequested = vi.fn();
    fixture.componentInstance.stateQueryRequested.subscribe(stateQueryRequested);

    query('.card-header button')?.click();

    expect(text('.card-header button')).toBe('wifiRelays.pages.wifiRelayDetails.state.query');
    expect(stateQueryRequested).toHaveBeenCalledOnce();
  });

  describe('switching off', () => {
    it('should offer „Relais ausschalten …“ next to „Neu abfragen“ when asked to', async () => {
      await show({ ...on, showsSwitchOff: true });

      expect(text('.actions .switch-off-button')).toBe(
        'power_settings_new wifiRelays.pages.wifiRelayDetails.actions.switchOff',
      );
      expect(query('.actions .query-button')).not.toBeNull();
    });

    it('should not offer it otherwise', async () => {
      await show(on);

      expect(query('.switch-off-button')).toBeNull();
    });

    it('should ask for the switch-off dialog', async () => {
      await show({ ...on, showsSwitchOff: true });
      const switchOffRequested = vi.fn();
      fixture.componentInstance.switchOffRequested.subscribe(switchOffRequested);

      query('.switch-off-button')?.click();

      expect(switchOffRequested).toHaveBeenCalledOnce();
    });
  });
});
