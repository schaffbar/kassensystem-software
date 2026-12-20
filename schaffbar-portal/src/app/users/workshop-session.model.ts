import { WorkshopSessionStatus } from '../shared/models/workshop-session-status';

export interface WorkshopSession {
  id: string;
  customerId: string;
  startTime: Date;
  closeTime: Date | null;
  status: WorkshopSessionStatus;
  workshopUsages: WorkshopUsage[];
  totalWorkshopDurationInMinutes: number;
  totalWorkshopUnits: number;
  toolUsageSummaries: ToolUsageSummary[];
}

export interface WorkshopUsage {
  id: string;
  entryTime: Date;
  exitTime: Date | null;
  durationInMinutes: number | null;
  unitsUsed: number | null;
}

export interface ToolUsageSummary {
  toolId: string;
  toolName: string | null; // null if the tool has been deleted
  running: boolean;
  totalDurationInMinutes: number;
  totalUnits: number;
  usages: ToolUsage[];
}

export interface ToolUsage {
  id: string;
  startTime: Date;
  endTime: Date | null;
  durationInMinutes: number | null;
  unitsUsed: number | null;
}

// checked in and not checked out yet – at the gate or in the portal (WU-8)
export function isInWorkshop(session: WorkshopSession): boolean {
  return session.workshopUsages.some((usage) => usage.exitTime === null);
}

// the backend closes a session only when nothing runs any more (WS-5) – so only after checking out
export function canCloseWorkshopSession(session: WorkshopSession): boolean {
  return !hasRunningUsage(session);
}

export function hasRunningUsage(session: WorkshopSession): boolean {
  return (
    session.workshopUsages.some((usage) => usage.exitTime === null) ||
    session.toolUsageSummaries.some((summary) => summary.running)
  );
}

// ----------------------------------------------------------------------------
// check-in and check-out in the portal – when the gate or the tag fails (WU-8)

// one running visit at a time (WU-1): without an open session the check-in starts one (WU-4), with one whose visits
// have all ended it joins it
export function canCheckIn(session: WorkshopSession | null): boolean {
  return !session || !isInWorkshop(session);
}

// only a running visit can end (WU-2)
export function canCheckOut(session: WorkshopSession | null): boolean {
  return !!session && isInWorkshop(session);
}

// what the dialog shows once its request has ended – it closes on success
export type CheckInResult = 'checkedIn' | 'alreadyIn' | 'failed';
export type CheckOutResult = 'checkedOut' | 'alreadyOut' | 'failed';

// already in (WU-1) is no error: most likely the person has just checked in at the gate, nothing was changed
export function toFailedCheckInResult(problemCode: string | null): Exclude<CheckInResult, 'checkedIn'> {
  return problemCode === 'CUSTOMER_ALREADY_IN_WORKSHOP' ? 'alreadyIn' : 'failed';
}

// no running visit (WU-2) – or, since the page was loaded, the visit ended and the session was closed too (WU-9): the
// same fact for the staff, the person is already out
export function toFailedCheckOutResult(problemCode: string | null): Exclude<CheckOutResult, 'checkedOut'> {
  return problemCode === 'NO_RUNNING_WORKSHOP_USAGE_FOUND' || problemCode === 'NO_OPEN_WORKSHOP_SESSION'
    ? 'alreadyOut'
    : 'failed';
}

// ----------------------------------------------------------------------------
// commands

export interface CloseWorkshopSessionCommand {
  userId: string;
}

export interface CheckInUserCommand {
  userId: string;
}

export interface CheckOutUserCommand {
  userId: string;
}
