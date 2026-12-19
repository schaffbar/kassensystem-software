import { format, parseISO } from 'date-fns';

import {
  BatchCertifyRequest,
  ToolCertificationApiModel,
} from '../shared/api/tool-certifications/tool-certification.api-model';
import { BatchCreateToolCertificationsCommand, ToolCertification } from './tool-certification.model';

const ISO_DATE = 'yyyy-MM-dd';

// ----------------------------------------------------------------------------
// API model → feature model

export function toToolCertification(apiModel: ToolCertificationApiModel): ToolCertification {
  return {
    id: apiModel.id,
    customerId: apiModel.customerId,
    toolId: apiModel.toolId,
    status: apiModel.status,
    certifiedAt: parseISO(apiModel.certifiedAt),
    certifiedBy: apiModel.certifiedBy,
  };
}

// ----------------------------------------------------------------------------
// command → request

export function toBatchCertifyRequest(command: BatchCreateToolCertificationsCommand): BatchCertifyRequest {
  return {
    customerIds: command.userIds,
    toolId: command.toolId,
    certifiedBy: command.certifiedBy,
    certifiedOn: format(command.certifiedOn, ISO_DATE),
  };
}
