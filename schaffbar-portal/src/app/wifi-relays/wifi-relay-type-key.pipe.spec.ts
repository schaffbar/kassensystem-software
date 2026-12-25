import { describe, expect, it } from 'vitest';

import { WifiRelayType } from '../shared/models/wifi-relay-type';
import { WifiRelayTypeKeyPipe } from './wifi-relay-type-key.pipe';

describe('WifiRelayTypeKeyPipe', () => {
  const pipe = new WifiRelayTypeKeyPipe();

  it('should return the translation key of the type', () => {
    expect(pipe.transform(WifiRelayType.Shelly1)).toBe('wifiRelays.types.SHELLY_1');
    expect(pipe.transform(WifiRelayType.Shelly1Gen3)).toBe('wifiRelays.types.SHELLY_1_GEN3');
  });
});
