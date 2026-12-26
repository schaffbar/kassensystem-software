import { parseISO } from 'date-fns';

import {
  CreateWifiRelayRequest,
  UpdateWifiRelayRequest,
  WifiRelayApiModel,
  WifiRelayConnectionTestApiModel,
  WifiRelayStateApiModel,
} from '../shared/api/wifi-relays/wifi-relay.api-model';
import {
  CreateWifiRelayCommand,
  UpdateWifiRelayCommand,
  WifiRelay,
  WifiRelayConnectionTest,
  WifiRelayStateReading,
} from './wifi-relay.model';

// ----------------------------------------------------------------------------
// API model → feature model

export function toWifiRelay(apiModel: WifiRelayApiModel): WifiRelay {
  return {
    id: apiModel.id,
    type: apiModel.type,
    ipAddress: apiModel.ipAddress,
    socketName: apiModel.socketName,
    createdAt: parseISO(apiModel.createdAt),
  };
}

export function toWifiRelayStateReading(apiModel: WifiRelayStateApiModel): WifiRelayStateReading {
  return {
    state: apiModel.state,
    queriedAt: parseISO(apiModel.queriedAt),
  };
}

export function toWifiRelayConnectionTest(apiModel: WifiRelayConnectionTestApiModel): WifiRelayConnectionTest {
  return {
    state: apiModel.state,
    responseTimeInMillis: apiModel.responseTimeInMillis,
    testedAt: parseISO(apiModel.testedAt),
  };
}

// ----------------------------------------------------------------------------
// command → request

export function toCreateWifiRelayRequest(command: CreateWifiRelayCommand): CreateWifiRelayRequest {
  return {
    type: command.type,
    ipAddress: command.ipAddress,
    socketName: command.socketName ?? null,
  };
}

export function toUpdateWifiRelayRequest(command: UpdateWifiRelayCommand): UpdateWifiRelayRequest {
  return {
    type: command.type,
    ipAddress: command.ipAddress,
    socketName: command.socketName ?? null,
  };
}
