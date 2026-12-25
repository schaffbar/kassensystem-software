import { parseISO } from 'date-fns';

import {
  CreateWifiRelayRequest,
  UpdateWifiRelayRequest,
  WifiRelayApiModel,
} from '../shared/api/wifi-relays/wifi-relay.api-model';
import { CreateWifiRelayCommand, UpdateWifiRelayCommand, WifiRelay } from './wifi-relay.model';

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
