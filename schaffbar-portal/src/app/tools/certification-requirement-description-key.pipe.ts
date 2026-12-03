import { Pipe, PipeTransform } from '@angular/core';

import { CertificationRequirement } from '../shared/models/certification-requirement';

@Pipe({ name: 'certificationRequirementDescriptionKey' })
export class CertificationRequirementDescriptionKeyPipe implements PipeTransform {
  transform(certificationRequirement: CertificationRequirement): string {
    return `tools.certificationRequirementDescriptions.${certificationRequirement}`;
  }
}
