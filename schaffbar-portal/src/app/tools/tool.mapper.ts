import { ActiveToolUsageApiModel } from '../shared/api/dashboard/dashboard.api-model';
import {
  CreateToolRequest,
  InstructorsRequest,
  SetWlanRelaisRequest,
  ToolApiModel,
  UpdateToolRequest,
} from '../shared/api/tools/tool.api-model';
import {
  AddToolInstructorsCommand,
  CreateToolCommand,
  RemoveToolInstructorsCommand,
  SetWlanRelaisCommand,
  Tool,
  ToolListItem,
  ToolUser,
  UpdateToolCommand,
} from './tool.model';

// ----------------------------------------------------------------------------
// API model → feature model

export function toTool(apiModel: ToolApiModel): Tool {
  return {
    id: apiModel.id,
    name: apiModel.name,
    description: apiModel.description,
    area: apiModel.area,
    certificationRequirement: apiModel.certificationRequirement,
    rfidReaderId: apiModel.rfidReaderId,
    ipAddress: apiModel.ipAddress,
    wlanRelaisType: apiModel.wlanRelaisType,
    instructors: apiModel.instructors,
  };
}

// a tool is in use while the dashboard lists it as active
export function toToolListItems(tools: ToolApiModel[], activeTools: ActiveToolUsageApiModel[]): ToolListItem[] {
  const usersByToolId = new Map(activeTools.map((activeTool) => [activeTool.toolId, toToolUser(activeTool)]));
  return tools.map((tool) => ({ ...toTool(tool), usedBy: usersByToolId.get(tool.id) ?? null }));
}

function toToolUser(activeTool: ActiveToolUsageApiModel): ToolUser {
  return { userId: activeTool.customerId, name: `${activeTool.firstName} ${activeTool.lastName}` };
}

// ----------------------------------------------------------------------------
// command → request

export function toCreateToolRequest(command: CreateToolCommand): CreateToolRequest {
  return {
    name: command.name,
    description: command.description ?? null,
    area: command.area,
    certificationRequirement: command.certificationRequirement,
  };
}

export function toUpdateToolRequest(command: UpdateToolCommand): UpdateToolRequest {
  return {
    name: command.name,
    description: command.description ?? null,
    area: command.area,
    certificationRequirement: command.certificationRequirement,
  };
}

export function toSetWlanRelaisRequest(command: SetWlanRelaisCommand): SetWlanRelaisRequest {
  return {
    wlanRelaisType: command.wlanRelaisType,
    ipAddress: command.ipAddress,
  };
}

export function toInstructorsRequest(
  command: AddToolInstructorsCommand | RemoveToolInstructorsCommand,
): InstructorsRequest {
  return {
    instructorIds: command.instructorIds,
  };
}
