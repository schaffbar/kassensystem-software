import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatSnackBar } from '@angular/material/snack-bar';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';

import { environment } from '../../environments/environment';
import { ActiveToolUsageApiModel } from '../shared/api/dashboard/dashboard.api-model';
import { toolFixture } from '../shared/api/tools/tool.api-fixtures';
import { CertificationRequirement } from '../shared/models/certification-requirement';
import { ToolArea } from '../shared/models/tool-area';
import { toToolListItems } from './tool.mapper';
import { ToolsStore } from './tools.store';

describe('ToolsStore', () => {
  const url = `${environment.apiBaseUrl}/api/v1/tools`;
  const activeToolsUrl = `${environment.apiBaseUrl}/api/v1/dashboard/active-tools`;
  const tools = [toolFixture()];
  const activeTools: ActiveToolUsageApiModel[] = [
    { toolId: 'tool-1', toolName: 'Bandsäge', customerId: 'user-1', firstName: 'Anna', lastName: 'Becker' },
  ];

  let store: InstanceType<typeof ToolsStore>;
  let httpMock: HttpTestingController;
  let openSnackBar: Mock;
  let instant: MockInstance<TranslateService['instant']>;

  beforeEach(() => {
    openSnackBar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: MatSnackBar, useValue: { open: openSnackBar } },
      ],
    });
    store = TestBed.inject(ToolsStore);
    httpMock = TestBed.inject(HttpTestingController);
    instant = vi.spyOn(TestBed.inject(TranslateService), 'instant');
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  // lets the resource react and send its request
  function trigger(): void {
    TestBed.tick();
  }

  // processes the flushed response
  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  // the key and the parameters the store chooses – showing and translating it is tested in mutation.spec.ts
  function expectSuccessMessage(key: string, params?: Record<string, unknown>): void {
    expect(instant).toHaveBeenCalledExactlyOnceWith(key, params);
    expect(openSnackBar).toHaveBeenCalledOnce();
  }

  const expectLoad = (): TestRequest => httpMock.expectOne((req) => req.method === 'GET' && req.url === url);
  const expectActiveToolsLoad = (): TestRequest =>
    httpMock.expectOne((req) => req.method === 'GET' && req.url === activeToolsUrl);

  async function load(): Promise<void> {
    trigger();
    expectLoad().flush(tools);
    expectActiveToolsLoad().flush(activeTools);
    await settle();
  }

  it('should load all tools with the person using them on first use', async () => {
    await load();

    expect(store.tools()).toEqual(toToolListItems(tools, activeTools));
    expect(store.tools()[0].usedBy).toEqual({ userId: 'user-1', name: 'Anna Becker' });
    expect(store.isLoading()).toBe(false);
  });

  it('should reload the tools on request', async () => {
    await load();

    store.reloadTools();
    trigger();
    expectLoad().flush([]);
    expectActiveToolsLoad().flush([]);
    await settle();

    expect(store.tools()).toEqual([]);
  });

  it('should reload the tools after creating one', async () => {
    await load();

    store.createTool({
      name: 'Drechselbank',
      area: ToolArea.Wood,
      certificationRequirement: CertificationRequirement.Red,
    });
    trigger();
    const create = httpMock.expectOne((req) => req.method === 'POST' && req.url === url);
    expect(create.request.body).toEqual({
      name: 'Drechselbank',
      description: null,
      area: ToolArea.Wood,
      certificationRequirement: CertificationRequirement.Red,
    });
    expect(store.createTool.isPending()).toBe(true);
    create.flush({});
    trigger();

    expectLoad().flush([...tools, toolFixture({ id: 'tool-2', name: 'Drechselbank' })]);
    await settle();
    expect(store.tools()).toHaveLength(2);
    expect(store.createTool.isPending()).toBe(false);
    expectSuccessMessage('tools.messages.createTool', { name: 'Drechselbank' });
  });

  it('should reload the tools after deleting one and name the deleted tool', async () => {
    await load();

    store.deleteTool({ toolId: 'tool-1' });
    trigger();
    httpMock.expectOne({ method: 'DELETE', url: `${url}/tool-1` }).flush(null);
    trigger();

    expectLoad().flush([]);
    await settle();
    expect(store.tools()).toEqual([]);
    expectSuccessMessage('tools.messages.deleteTool', { name: 'Bandsäge' });
  });

  it('should expose a load error for a response that does not match the schema', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    trigger();
    expectLoad().flush([{ id: 'id-1' }]);
    expectActiveToolsLoad().flush([]);
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.tools()).toEqual([]);
  });

  it('should expose a load error', async () => {
    trigger();
    expectLoad().flush('boom', { status: 500, statusText: 'Server Error' });
    expectActiveToolsLoad().flush([]);
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.tools()).toEqual([]);
  });
});
