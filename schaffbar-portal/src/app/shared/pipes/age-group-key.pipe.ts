import { Pipe, PipeTransform } from '@angular/core';

import { AgeGroup } from '../models/age-group';

@Pipe({ name: 'ageGroupKey' })
export class AgeGroupKeyPipe implements PipeTransform {
  transform(ageGroup: AgeGroup): string {
    return `shared.ageGroups.${ageGroup.toLowerCase()}`;
  }
}
