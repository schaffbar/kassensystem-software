import { describe, expect, it } from 'vitest';

import { WorkshopSessionStatus } from '../shared/models/workshop-session-status';
import {
  canCheckIn,
  canCheckOut,
  canCloseWorkshopSession,
  isInWorkshop,
  toFailedCheckInResult,
  toFailedCheckOutResult,
  WorkshopSession,
} from './workshop-session.model';

describe('workshop-session.model', () => {
  const at = (hours: number) => new Date(2026, 10, 9, hours);
  const checkedOut: WorkshopSession = {
    id: 'session-1',
    customerId: 'user-1',
    startTime: at(14),
    closeTime: null,
    status: WorkshopSessionStatus.Open,
    workshopUsages: [{ id: 'w-1', entryTime: at(14), exitTime: at(16), durationInMinutes: 120, unitsUsed: 2 }],
    totalWorkshopDurationInMinutes: 120,
    totalWorkshopUnits: 2,
    toolUsageSummaries: [],
  };

  it('should close a session after checking out', () => {
    expect(isInWorkshop(checkedOut)).toBe(false);
    expect(canCloseWorkshopSession(checkedOut)).toBe(true);
  });

  it('should not close a session while the user is in the workshop', () => {
    const inside: WorkshopSession = {
      ...checkedOut,
      workshopUsages: [
        ...checkedOut.workshopUsages,
        { id: 'w-2', entryTime: at(17), exitTime: null, durationInMinutes: null, unitsUsed: null },
      ],
    };

    expect(isInWorkshop(inside)).toBe(true);
    expect(canCloseWorkshopSession(inside)).toBe(false);
  });

  it('should not close a session while a tool is running', () => {
    const toolRunning: WorkshopSession = {
      ...checkedOut,
      toolUsageSummaries: [
        { toolId: 'tool-1', toolName: 'Bandsäge', running: true, totalDurationInMinutes: 0, totalUnits: 0, usages: [] },
      ],
    };

    expect(canCloseWorkshopSession(toolRunning)).toBe(false);
  });
  describe('check-in and check-out in the portal', () => {
    const inside: WorkshopSession = {
      ...checkedOut,
      workshopUsages: [
        ...checkedOut.workshopUsages,
        { id: 'w-2', entryTime: at(17), exitTime: null, durationInMinutes: null, unitsUsed: null },
      ],
    };

    it('should check in without an open session – the check-in starts one (WU-4)', () => {
      expect(canCheckIn(null)).toBe(true);
      expect(canCheckOut(null)).toBe(false);
    });

    it('should check in again after checking out – the visit joins the open session', () => {
      expect(canCheckIn(checkedOut)).toBe(true);
      expect(canCheckOut(checkedOut)).toBe(false);
    });

    it('should only check out while a visit runs (WU-1, WU-2)', () => {
      expect(canCheckIn(inside)).toBe(false);
      expect(canCheckOut(inside)).toBe(true);
    });

    it('should show "already in" for CUSTOMER_ALREADY_IN_WORKSHOP and "failed" for everything else', () => {
      expect(toFailedCheckInResult('CUSTOMER_ALREADY_IN_WORKSHOP')).toBe('alreadyIn');
      expect(toFailedCheckInResult('RESOURCE_NOT_FOUND')).toBe('failed');
      expect(toFailedCheckInResult(null)).toBe('failed');
    });

    it('should show "already out" for NO_RUNNING_WORKSHOP_USAGE_FOUND and NO_OPEN_WORKSHOP_SESSION', () => {
      expect(toFailedCheckOutResult('NO_RUNNING_WORKSHOP_USAGE_FOUND')).toBe('alreadyOut');
      expect(toFailedCheckOutResult('NO_OPEN_WORKSHOP_SESSION')).toBe('alreadyOut');
      expect(toFailedCheckOutResult('RESOURCE_NOT_FOUND')).toBe('failed');
      expect(toFailedCheckOutResult(null)).toBe('failed');
    });
  });
});
