import { provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it } from 'vitest';

import { WorkshopSessionStatus } from '../../../../shared/models/workshop-session-status';
import { UserOpenSessionComponent } from '../../../components/user-open-session/user-open-session.component';
import { ToolUsage, WorkshopSession } from '../../../workshop-session.model';
import { UserDetailStore } from '../user-detail.store';
import { UserDetailTabSessionComponent } from './user-detail-tab-session.component';

describe('UserDetailTabSessionComponent', () => {
  const at = (hours: number, minutes: number) => new Date(2026, 10, 9, hours, minutes);
  // an ended usage with its minutes and units (TU-13: each started 6 minutes), a running one with null
  const toolUsage = (id: string, start: Date, end: { at: Date; minutes: number; units: number } | null): ToolUsage => ({
    id,
    startTime: start,
    endTime: end?.at ?? null,
    durationInMinutes: end?.minutes ?? null,
    unitsUsed: end?.units ?? null,
  });
  // two stays: 17:49–19:04 and since 19:49; the tools in mixed order, as the backend sends them per tool
  const session: WorkshopSession = {
    id: 'session-1',
    customerId: 'user-1',
    startTime: at(17, 49),
    closeTime: null,
    status: WorkshopSessionStatus.Open,
    workshopUsages: [
      { id: 'w-2', entryTime: at(19, 49), exitTime: null, durationInMinutes: null, unitsUsed: null },
      { id: 'w-1', entryTime: at(17, 49), exitTime: at(19, 4), durationInMinutes: 75, unitsUsed: 2 },
    ],
    totalWorkshopDurationInMinutes: 100,
    totalWorkshopUnits: 3,
    toolUsageSummaries: [
      {
        toolId: 'tool-1',
        toolName: 'Kreissäge',
        running: true,
        totalDurationInMinutes: 29,
        totalUnits: 6,
        usages: [
          toolUsage('k-1', at(17, 50), { at: at(17, 54), minutes: 4, units: 1 }),
          toolUsage('k-2', at(18, 30), { at: at(18, 55), minutes: 25, units: 5 }),
          toolUsage('k-3', at(19, 50), null),
        ],
      },
      {
        toolId: 'tool-2',
        toolName: 'Bandsäge',
        running: false,
        totalDurationInMinutes: 14,
        totalUnits: 3,
        usages: [toolUsage('b-1', at(18, 20), { at: at(18, 34), minutes: 14, units: 3 })],
      },
    ],
  };

  let fixture: ComponentFixture<UserDetailTabSessionComponent>;
  let openSession: WritableSignal<WorkshopSession | null>;

  beforeEach(async () => {
    openSession = signal(session);

    await TestBed.configureTestingModule({
      imports: [UserDetailTabSessionComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: UserDetailStore, useValue: { openSession } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDetailTabSessionComponent);
    await fixture.whenStable();
  });

  function viewModel() {
    return fixture.debugElement.query(By.directive(UserOpenSessionComponent)).componentInstance.userOpenSession();
  }

  it('should list the stays oldest first, each with the tools started during it in their order', () => {
    const stays = viewModel().stays;

    expect(stays.map((stay: { id: string }) => stay.id)).toEqual(['w-1', 'w-2']);
    expect(stays[0].toolUsages.map((usage: { id: string }) => usage.id)).toEqual(['k-1', 'b-1', 'k-2']);
    expect(stays[1].toolUsages).toEqual([
      { id: 'k-3', toolName: 'Kreissäge', startTime: at(19, 50), endTime: null, durationInMinutes: null, units: null },
    ]);
    expect(stays[0]).toEqual(
      expect.objectContaining({ startTime: at(17, 49), endTime: at(19, 4), durationInMinutes: 75, units: 2 }),
    );
  });

  it('should add a tool usage outside of every stay to the last stay before it', async () => {
    openSession.set({
      ...session,
      toolUsageSummaries: [
        {
          ...session.toolUsageSummaries[1],
          usages: [toolUsage('b-2', at(19, 20), { at: at(19, 25), minutes: 5, units: 1 })],
        },
      ],
    });
    await fixture.whenStable();

    expect(viewModel().stays[0].toolUsages.map((usage: { id: string }) => usage.id)).toEqual(['b-2']);
  });

  it('should sum up the session and each tool, sorted by name', () => {
    expect(viewModel()).toEqual(
      expect.objectContaining({
        workshopMinutes: 100,
        workshopUnits: 3,
        toolUnits: 9,
        tools: [
          { toolId: 'tool-2', toolName: 'Bandsäge', usages: 1, minutes: 14, units: 3 },
          { toolId: 'tool-1', toolName: 'Kreissäge', usages: 3, minutes: 29, units: 6 },
        ],
      }),
    );
  });

  it('should show an empty state without an open session', async () => {
    openSession.set(null);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('schbar-user-open-session')).toBeNull();
    expect(fixture.nativeElement.querySelector('schbar-empty-state')).not.toBeNull();
  });
});
