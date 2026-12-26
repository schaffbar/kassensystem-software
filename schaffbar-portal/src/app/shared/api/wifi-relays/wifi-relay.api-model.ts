import * as z from 'zod';

import { WifiRelayState } from '../../models/wifi-relay-state';
import { WifiRelayType } from '../../models/wifi-relay-type';

export const wifiRelaySchema = z.object({
  id: z.string(),
  type: z.enum(WifiRelayType),
  ipAddress: z.string(),
  socketName: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export type WifiRelayApiModel = z.infer<typeof wifiRelaySchema>;

export const wifiRelayStateSchema = z.object({
  state: z.enum(WifiRelayState),
  queriedAt: z.iso.datetime(),
});

export type WifiRelayStateApiModel = z.infer<typeof wifiRelayStateSchema>;

export const wifiRelayConnectionTestSchema = z.object({
  state: z.enum(WifiRelayState),
  // null exactly when the relay does not answer (UNREACHABLE)
  responseTimeInMillis: z.number().nullable(),
  testedAt: z.iso.datetime(),
});

export type WifiRelayConnectionTestApiModel = z.infer<typeof wifiRelayConnectionTestSchema>;

// ----------------------------------------------------------------------------
// requests

export interface CreateWifiRelayRequest {
  type: WifiRelayType;
  ipAddress: string;
  socketName: string | null;
}

export interface UpdateWifiRelayRequest {
  type: WifiRelayType;
  ipAddress: string;
  socketName: string | null;
}
