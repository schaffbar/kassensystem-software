import { computed, inject } from '@angular/core';

import { signalStore, withComputed, withMethods, withProps } from '@ngrx/signals';

import { DashboardApiService } from '../shared/api/dashboard/dashboard.api-service';
import { ToolsApiService } from '../shared/api/tools/tools.api-service';
import { mutation } from '../shared/state/mutation';
import { toCreateToolRequest, toToolListItems } from './tool.mapper';
import { CreateToolCommand, DeleteToolCommand } from './tool.model';

export const ToolsStore = signalStore(
  { providedIn: 'root' },
  withProps(() => {
    const toolsApi = inject(ToolsApiService);
    return {
      _toolsApi: toolsApi,
      // both load on first use of the store; the active tools tell who uses a tool right now
      _toolsResource: toolsApi.toolsResource(),
      _activeToolsResource: inject(DashboardApiService).activeToolsResource(),
    };
  }),
  withComputed(({ _toolsResource, _activeToolsResource }) => ({
    // hasValue() stays true while reloading, so the list keeps showing the entries instead of flickering
    tools: computed(() =>
      _toolsResource.hasValue()
        ? toToolListItems(_toolsResource.value(), _activeToolsResource.hasValue() ? _activeToolsResource.value() : [])
        : [],
    ),
    isLoading: computed(() => _toolsResource.isLoading() || _activeToolsResource.isLoading()),
    hasLoadError: computed(() => !!_toolsResource.error() || !!_activeToolsResource.error()),
  })),
  withMethods((store) => ({
    reloadTools(): void {
      store._toolsResource.reload();
      store._activeToolsResource.reload();
    },
    createTool: mutation<CreateToolCommand>({
      request: (command) => store._toolsApi.createTool(toCreateToolRequest(command)),
      onSuccess: () => store._toolsResource.reload(),
      successMessage: (command) => ({ key: 'tools.messages.createTool', params: { name: command.name } }),
    }),
    deleteTool: mutation<DeleteToolCommand>({
      request: (command) => store._toolsApi.deleteTool(command.toolId),
      onSuccess: () => store._toolsResource.reload(),
      // the row that is deleted – a delete is only started from a row of the list
      successMessage: (command) => ({
        key: 'tools.messages.deleteTool',
        params: { name: store.tools().find((tool) => tool.id === command.toolId)?.name ?? '' },
      }),
    }),
  })),
);
