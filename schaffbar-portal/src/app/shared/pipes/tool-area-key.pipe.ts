import { Pipe, PipeTransform } from '@angular/core';

import { ToolArea } from '../models/tool-area';

@Pipe({ name: 'toolAreaKey' })
export class ToolAreaKeyPipe implements PipeTransform {
  transform(area: ToolArea): string {
    return `shared.toolAreas.${area}`;
  }
}
