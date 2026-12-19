import { ToolCertificationStatus } from '../shared/models/tool-certification-status';

export interface ToolCertification {
  id: string;
  customerId: string;
  toolId: string;
  status: ToolCertificationStatus;
  certifiedAt: Date;
  certifiedBy: string;
}

// ----------------------------------------------------------------------------
// status changes

// an active certification can be paused, a paused one reactivated; both can be revoked – a revoked one is final
export function canPauseToolCertification(status: ToolCertificationStatus): boolean {
  return status === ToolCertificationStatus.Active;
}

export function canReactivateToolCertification(status: ToolCertificationStatus): boolean {
  return status === ToolCertificationStatus.Paused;
}

export function canRevokeToolCertification(status: ToolCertificationStatus): boolean {
  return status !== ToolCertificationStatus.Revoked;
}

// ----------------------------------------------------------------------------
// commands

export interface BatchCreateToolCertificationsCommand {
  userIds: string[];
  toolId: string;
  certifiedBy: string;
  // the day of the certification for the whole batch – today or an earlier day (TC-6)
  certifiedOn: Date;
}

export interface DeleteToolCertificationCommand {
  userId: string;
  toolId: string;
}

export interface PauseToolCertificationCommand {
  userId: string;
  toolId: string;
}

export interface ReactivateToolCertificationCommand {
  userId: string;
  toolId: string;
}

export interface RevokeToolCertificationCommand {
  userId: string;
  toolId: string;
}
