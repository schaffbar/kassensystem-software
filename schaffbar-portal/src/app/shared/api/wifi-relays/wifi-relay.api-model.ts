import * as z from 'zod';

import { WifiRelayType } from '../../models/wifi-relay-type';

export const wifiRelaySchema = z.object({
  id: z.string(),
  type: z.enum(WifiRelayType),
  ipAddress: z.string(),
  socketName: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export type WifiRelayApiModel = z.infer<typeof wifiRelaySchema>;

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
