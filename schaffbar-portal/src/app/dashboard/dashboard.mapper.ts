import { parseISO } from 'date-fns';

import { CustomerApiModel } from '../shared/api/customers/customer.api-model';
import {
  ActiveToolUsageApiModel,
  ActiveWorkshopUserApiModel,
  CheckInsTodayApiModel,
} from '../shared/api/dashboard/dashboard.api-model';
import { RfidReaderApiModel } from '../shared/api/rfid-readers/rfid-reader.api-model';
import { ToolApiModel } from '../shared/api/tools/tool.api-model';
import { ActiveTool, ActiveUser, CheckInsToday, RfidReader, Tool, User } from './dashboard.model';

// ----------------------------------------------------------------------------
// API model → feature model

export function toActiveUser(apiModel: ActiveWorkshopUserApiModel): ActiveUser {
  return {
    customerId: apiModel.customerId,
    firstName: apiModel.firstName,
    lastName: apiModel.lastName,
    entryTime: parseISO(apiModel.entryTime),
  };
}

export function toActiveTool(apiModel: ActiveToolUsageApiModel): ActiveTool {
  return {
    toolId: apiModel.toolId,
    toolName: apiModel.toolName,
    customerId: apiModel.customerId,
    firstName: apiModel.firstName,
    lastName: apiModel.lastName,
  };
}

export function toTool(apiModel: ToolApiModel): Tool {
  return {
    id: apiModel.id,
    name: apiModel.name,
    area: apiModel.area,
    rfidReaderId: apiModel.rfidReaderId,
    wlanRelaisType: apiModel.wlanRelaisType,
  };
}

export function toUser(apiModel: CustomerApiModel): User {
  return {
    id: apiModel.id,
    ageGroup: apiModel.ageGroup,
    clubMember: apiModel.clubMember,
  };
}

export function toRfidReader(apiModel: RfidReaderApiModel): RfidReader {
  return {
    id: apiModel.id,
    name: apiModel.name,
    macAddress: apiModel.macAddress,
    type: apiModel.type,
  };
}

export function toCheckInsToday(apiModel: CheckInsTodayApiModel): CheckInsToday {
  return {
    total: apiModel.totalCheckIns,
    checkedOut: apiModel.checkedOutCheckIns,
  };
}
