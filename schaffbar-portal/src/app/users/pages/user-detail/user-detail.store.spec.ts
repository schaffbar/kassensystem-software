import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { MatSnackBar } from '@angular/material/snack-bar';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';

import { environment } from '../../../../environments/environment';
import { customerFixture } from '../../../shared/api/customers/customer.api-fixtures';
import { SHOW_ERROR_SNACKBAR } from '../../../shared/api/error-snackbar';
import { RfidTagAssignmentApiModel } from '../../../shared/api/rfid-tag-assignments/rfid-tag-assignment.api-model';
import { ToolCertificationApiModel } from '../../../shared/api/tool-certifications/tool-certification.api-model';
import { toolFixture } from '../../../shared/api/tools/tool.api-fixtures';
import {
  toolUsageSummaryFixture,
  workshopSessionFixture,
  workshopUsageFixture,
} from '../../../shared/api/workshop-sessions/workshop-session.api-fixtures';
import { WorkshopSessionApiModel } from '../../../shared/api/workshop-sessions/workshop-session.api-model';
import { RfidTagAssignmentStatus } from '../../../shared/models/rfid-tag-assignment-status';
import { RfidTagAssignmentType } from '../../../shared/models/rfid-tag-assignment-type';
import { ToolCertificationStatus } from '../../../shared/models/tool-certification-status';
import { toRfidTagAssignment } from '../../rfid-tag-assignment.mapper';
import { toToolCertification } from '../../tool-certification.mapper';
import { toTool } from '../../tool.mapper';
import { toUser } from '../../user.mapper';
import { toWorkshopSession } from '../../workshop-session.mapper';
import { UserDetailStore } from './user-detail.store';

describe('UserDetailStore', () => {
  const api = `${environment.apiBaseUrl}/api/v1`;
  const user = customerFixture();
  const assignment: RfidTagAssignmentApiModel = {
    id: 'a-1',
    customerId: 'user-1',
    assignmentType: RfidTagAssignmentType.Fixed,
    status: RfidTagAssignmentStatus.Assigned,
    rfidTagId: 'tag-1',
    assignmentDate: '2026-10-31T10:00:00Z',
  };
  const session = workshopSessionFixture({
    workshopUsages: [
      workshopUsageFixture({ id: 'u-1', exitTime: '2026-10-31T10:30:00Z', durationInMinutes: 30, unitsUsed: 1 }),
      workshopUsageFixture({
        id: 'u-2',
        entryTime: '2026-10-31T11:00:00Z',
        exitTime: '2026-10-31T11:45:00Z',
        durationInMinutes: 45,
        unitsUsed: 1,
      }),
    ],
    // the totals come from the backend (incl. running usages) and are not summed up again
    totalWorkshopDurationInMinutes: 80,
    totalWorkshopUnits: 3,
    toolUsageSummaries: [],
  });
  const certifications: ToolCertificationApiModel[] = [
    {
      id: 'cert-1',
      customerId: 'user-1',
      toolId: 'tool-1',
      status: ToolCertificationStatus.Active,
      certifiedAt: '2026-01-01T10:00:00Z',
      certifiedBy: 'instructor-1',
    },
  ];
  const instructor = customerFixture({ id: 'instructor-1', firstName: 'Paula', lastName: 'Richter' });

  let store: InstanceType<typeof UserDetailStore>;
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
        provideRouter([]),
        UserDetailStore,
      ],
    });
    store = TestBed.inject(UserDetailStore);
    httpMock = TestBed.inject(HttpTestingController);
    instant = vi.spyOn(TestBed.inject(TranslateService), 'instant');
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  // lets the resources react to signal changes and send their requests
  function trigger(): void {
    TestBed.tick();
  }

  // processes the flushed responses
  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  // the key and the parameters the store chooses – showing and translating it is tested in mutation.spec.ts
  function expectSuccessMessage(key: string, params?: Record<string, unknown>): void {
    expect(instant).toHaveBeenCalledExactlyOnceWith(key, params);
    expect(openSnackBar).toHaveBeenCalledOnce();
  }

  const expectGet = (url: string, param?: [string, string]): TestRequest =>
    httpMock.expectOne(
      (req) => req.method === 'GET' && req.url === url && (!param || req.params.get(param[0]) === param[1]),
    );
  const expectUser = () => expectGet(`${api}/customers/user-1`);
  const expectAssignment = () => expectGet(`${api}/rfid-tag-assignments`, ['customerId', 'user-1']);
  const expectSession = () => expectGet(`${api}/workshop-sessions/user-1/open`);
  const expectCertifications = () => expectGet(`${api}/tool-certifications`, ['customerId', 'user-1']);
  const expectTools = () => expectGet(`${api}/tools`);
  const expectUsers = () => expectGet(`${api}/customers`);
  const expectPut = (path: string): TestRequest =>
    httpMock.expectOne((req) => req.method === 'PUT' && req.url === `${api}${path}`);

  async function loadUser(
    options: { assignments?: RfidTagAssignmentApiModel[]; session?: WorkshopSessionApiModel | null } = {},
  ) {
    store.setUserId('user-1');
    trigger();
    expectUser().flush(user);
    expectAssignment().flush(options.assignments ?? [assignment]);
    expectSession().flush(options.session === undefined ? session : options.session);
    expectCertifications().flush(certifications);
    expectTools().flush([toolFixture()]);
    expectUsers().flush([user, instructor]);
    await settle();
  }

  it('should load only tools and users without an id', async () => {
    trigger();

    expectTools().flush([toolFixture()]);
    expectUsers().flush([user, instructor]);
    httpMock.expectNone(() => true);
    await settle();
    expect(store.user()).toBeNull();
    expect(store.tools()).toEqual([toTool(toolFixture())]);
  });

  it('should load user, assignment, open session and certifications when the id is set', async () => {
    await loadUser();

    expect(store.user()).toEqual(toUser(user));
    expect(store.rfidTagAssignment()).toEqual(toRfidTagAssignment(assignment));
    expect(store.openSession()).toEqual(toWorkshopSession(session));
    expect(store.canCloseWorkshopSession()).toBe(true);
    expect(store.canDeleteUser()).toBe(false);
    expect(store.isWaitingForRfidTag()).toBe(false);
    expect(store.toolCertifications()).toEqual(certifications.map(toToolCertification));
    expect(store.tools()).toEqual([toTool(toolFixture())]);
    expect(store.userNames().get('instructor-1')).toBe('Paula Richter');
    expect(store.hasLoadError()).toBe(false);
  });

  it('should treat an empty assignment list and an empty session body as "none", not as error', async () => {
    await loadUser({ assignments: [], session: null });

    expect(store.rfidTagAssignment()).toBeNull();
    expect(store.openSession()).toBeNull();
    expect(store.canCloseWorkshopSession()).toBe(false);
    expect(store.canDeleteUser()).toBe(true);
    expect(store.hasLoadError()).toBe(false);
  });

  it('should not close the session while the user is in the workshop', async () => {
    const running = workshopSessionFixture({
      workshopUsages: [workshopUsageFixture({ exitTime: null, durationInMinutes: null, unitsUsed: null })],
      toolUsageSummaries: [],
    });

    await loadUser({ session: running });

    expect(store.canCloseWorkshopSession()).toBe(false);
  });

  it('should not close the session while a tool is running', async () => {
    const running = workshopSessionFixture({ toolUsageSummaries: [toolUsageSummaryFixture({ running: true })] });

    await loadUser({ session: running });

    expect(store.canCloseWorkshopSession()).toBe(false);
  });

  // the saved user: Max Mustermann, 31.01.1990, no member, max@example.org, Hauptstraße 1, 12345 Berlin
  const unchanged = {
    userId: 'user-1',
    firstName: 'Max',
    lastName: 'Mustermann',
    dateOfBirth: new Date(1990, 0, 31),
    clubMember: false,
    email: 'max@example.org',
    addressLine1: 'Hauptstraße 1',
    postalCode: '12345',
    city: 'Berlin',
    country: 'Deutschland',
  };

  it('should only send the person when only the person changed and reload the user', async () => {
    await loadUser();

    store.updateUser({ ...unchanged, firstName: 'Moritz', clubMember: true });
    trigger();
    const update = expectPut('/customers/user-1');
    expect(update.request.body).toEqual({
      firstName: 'Moritz',
      lastName: 'Mustermann',
      dateOfBirth: '1990-01-31',
      clubMember: true,
    });
    update.flush(null);
    trigger();

    expectUser().flush(user);
    await settle();
    // the new name – the store still holds the old one until the reload
    expectSuccessMessage('users.messages.updateUser', { name: 'Moritz Mustermann' });
  });

  it('should send contact and address one after the other when both changed', async () => {
    await loadUser();

    store.updateUser({ ...unchanged, phone: '0123', addressLine1: 'Hauptstraße 2' });
    trigger();
    const contact = expectPut('/customers/user-1/contact');
    expect(contact.request.body).toEqual({ email: 'max@example.org', phone: '0123' });
    // the address waits for the contact
    httpMock.expectNone(`${api}/customers/user-1/address`);
    contact.flush(null);
    expect(openSnackBar).not.toHaveBeenCalled();

    const address = expectPut('/customers/user-1/address');
    expect(address.request.body).toEqual({
      addressLine1: 'Hauptstraße 2',
      addressLine2: null,
      postalCode: '12345',
      city: 'Berlin',
      country: 'Deutschland',
    });
    // one message for the whole command, after its last request
    expect(openSnackBar).not.toHaveBeenCalled();
    address.flush(null);
    trigger();

    expectUser().flush(user);
    await settle();
    expectSuccessMessage('users.messages.updateUser', { name: 'Max Mustermann' });
  });

  it('should go back to the user list after deleting the user and name the deleted user', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await loadUser({ session: null });

    store.deleteUser({ userId: 'user-1' });
    trigger();
    httpMock.expectOne((req) => req.method === 'DELETE' && req.url === `${api}/customers/user-1`).flush(null);
    await settle();

    expect(navigate).toHaveBeenCalledWith(['users']);
    expectSuccessMessage('users.messages.deleteUser', { name: 'Max Mustermann' });
  });

  it('should only reload the assignment after assigning an RFID tag', async () => {
    await loadUser({ assignments: [] });

    store.assignRfidTag({ userId: 'user-1', assignmentType: RfidTagAssignmentType.Fixed });
    trigger();
    const assign = httpMock.expectOne((req) => req.method === 'POST' && req.url === `${api}/rfid-tag-assignments`);
    expect(assign.request.body).toEqual({ customerId: 'user-1', assignmentType: 'FIXED' });
    assign.flush(null);
    trigger();

    expectAssignment().flush([assignment]);
    await settle();
    expect(store.rfidTagAssignment()).toEqual(toRfidTagAssignment(assignment));
    // the dialog "RFID-Tag zuweisen" shows the next step itself
    expect(openSnackBar).not.toHaveBeenCalled();
  });

  it('should unassign the RFID tag without a body and only reload the assignment', async () => {
    await loadUser();

    store.unassignRfidTag({ userId: 'user-1' });
    trigger();
    const unassign = expectPut('/rfid-tag-assignments/user-1/unassign');
    expect(unassign.request.body).toEqual({});
    unassign.flush(null);
    trigger();

    expectAssignment().flush([]);
    await settle();
    expect(store.rfidTagAssignment()).toBeNull();
    expectSuccessMessage('users.messages.unassignRfidTag');
  });

  it('should cancel the waiting request without a body and only reload the assignment', async () => {
    const waiting = { ...assignment, status: RfidTagAssignmentStatus.WaitingForAssignment, rfidTagId: null };
    await loadUser({ assignments: [waiting] });

    store.cancelRfidTagAssignment({ userId: 'user-1' });
    trigger();
    const cancel = expectPut('/rfid-tag-assignments/user-1/cancel');
    expect(cancel.request.body).toEqual({});
    cancel.flush(null);
    trigger();

    expectAssignment().flush([]);
    await settle();
    expect(store.rfidTagAssignment()).toBeNull();
    expect(store.isWaitingForRfidTag()).toBe(false);
    // the dialog goes back to "Art wählen" and the card changes by themselves
    expect(openSnackBar).not.toHaveBeenCalled();
  });

  it('should reload the assignment when cancelling fails – the tag may just have been assigned', async () => {
    const waiting = { ...assignment, status: RfidTagAssignmentStatus.WaitingForAssignment, rfidTagId: null };
    await loadUser({ assignments: [waiting] });

    store.cancelRfidTagAssignment({ userId: 'user-1' });
    trigger();
    expectPut('/rfid-tag-assignments/user-1/cancel').flush(
      { code: 'NO_RFID_TAG_ASSIGNMENT_WAITING' },
      { status: 409, statusText: 'Conflict' },
    );
    trigger();

    expectAssignment().flush([assignment]);
    await settle();
    expect(store.rfidTagAssignment()).toEqual(toRfidTagAssignment(assignment));
    expect(store.cancelRfidTagAssignment.isPending()).toBe(false);
    expect(openSnackBar).not.toHaveBeenCalled();
  });

  it('should only reload the open session after closing it', async () => {
    await loadUser();

    store.closeWorkshopSession({ userId: 'user-1' });
    trigger();
    httpMock
      .expectOne((req) => req.method === 'PUT' && req.url === `${api}/workshop-sessions/user-1/close`)
      .flush(null);
    trigger();

    expectSession().flush(null);
    await settle();
    expect(store.openSession()).toBeNull();
    expectSuccessMessage('users.messages.closeWorkshopSession');
  });

  describe('check-in and check-out in the portal', () => {
    const runningVisit = workshopSessionFixture({
      workshopUsages: [
        workshopUsageFixture({ exitTime: null, exitSource: null, durationInMinutes: null, unitsUsed: null }),
      ],
    });

    it('should offer the check-in without an open session and after checking out, the check-out while in', async () => {
      await loadUser({ session: null });
      expect(store.canCheckIn()).toBe(true);
      expect(store.canCheckOut()).toBe(false);

      store.reloadOpenSession();
      trigger();
      expectSession().flush(session);
      await settle();
      expect(store.canCheckIn()).toBe(true);
      expect(store.canCheckOut()).toBe(false);

      store.reloadOpenSession();
      trigger();
      expectSession().flush(runningVisit);
      await settle();
      expect(store.canCheckIn()).toBe(false);
      expect(store.canCheckOut()).toBe(true);
    });

    it('should offer neither while the open session could not be loaded', async () => {
      store.setUserId('user-1');
      trigger();
      expectUser().flush(user);
      expectAssignment().flush([assignment]);
      expectSession().flush('boom', { status: 500, statusText: 'Server Error' });
      expectCertifications().flush(certifications);
      expectTools().flush([toolFixture()]);
      expectUsers().flush([user, instructor]);
      await settle();

      expect(store.canCheckIn()).toBe(false);
      expect(store.canCheckOut()).toBe(false);
    });

    it('should check in without a snackbar on error, reload only the open session and confirm it', async () => {
      await loadUser({ session: null });

      store.checkInUser({ userId: 'user-1' });
      trigger();
      const checkIn = expectPut('/workshop-usages/user-1/check-in');
      expect(checkIn.request.body).toEqual({});
      expect(checkIn.request.context.get(SHOW_ERROR_SNACKBAR)).toBe(false);
      expect(store.checkInUser.isPending()).toBe(true);
      checkIn.flush(null);
      trigger();

      expectSession().flush(runningVisit);
      await settle();
      expect(store.checkInResult()).toBe('checkedIn');
      expect(store.canCheckOut()).toBe(true);
      expectSuccessMessage('users.messages.checkInUser', { name: 'Max Mustermann' });
    });

    it('should show "already in" and reload the open session when the gate was faster (WU-1)', async () => {
      await loadUser({ session: null });

      store.checkInUser({ userId: 'user-1' });
      trigger();
      expectPut('/workshop-usages/user-1/check-in').flush(
        { status: 409, code: 'CUSTOMER_ALREADY_IN_WORKSHOP' },
        { status: 409, statusText: 'Conflict' },
      );
      trigger();

      expectSession().flush(runningVisit);
      await settle();
      expect(store.checkInResult()).toBe('alreadyIn');
      expect(store.canCheckOut()).toBe(true);
      expect(openSnackBar).not.toHaveBeenCalled();
    });

    it('should show "failed" for any other error of the check-in and reload nothing', async () => {
      await loadUser({ session: null });

      store.checkInUser({ userId: 'user-1' });
      trigger();
      expectPut('/workshop-usages/user-1/check-in').flush('boom', { status: 500, statusText: 'Server Error' });
      await settle();

      expect(store.checkInResult()).toBe('failed');
      expect(store.checkInUser.isPending()).toBe(false);
      expect(openSnackBar).not.toHaveBeenCalled();

      store.clearCheckInResult();
      expect(store.checkInResult()).toBeNull();
    });

    it('should check out without a snackbar on error, reload only the open session and confirm it', async () => {
      await loadUser({ session: runningVisit });

      store.checkOutUser({ userId: 'user-1' });
      trigger();
      const checkOut = expectPut('/workshop-usages/user-1/check-out');
      expect(checkOut.request.body).toEqual({});
      expect(checkOut.request.context.get(SHOW_ERROR_SNACKBAR)).toBe(false);
      checkOut.flush(null);
      trigger();

      expectSession().flush(session);
      await settle();
      expect(store.checkOutResult()).toBe('checkedOut');
      expect(store.canCheckIn()).toBe(true);
      expectSuccessMessage('users.messages.checkOutUser', { name: 'Max Mustermann' });
    });

    it.each(['NO_RUNNING_WORKSHOP_USAGE_FOUND', 'NO_OPEN_WORKSHOP_SESSION'])(
      'should show "already out" for %s and reload the open session',
      async (code) => {
        await loadUser({ session: runningVisit });

        store.checkOutUser({ userId: 'user-1' });
        trigger();
        expectPut('/workshop-usages/user-1/check-out').flush(
          { status: 409, code },
          { status: 409, statusText: 'Conflict' },
        );
        trigger();

        expectSession().flush(null);
        await settle();
        expect(store.checkOutResult()).toBe('alreadyOut');
        expect(store.openSession()).toBeNull();
        expect(openSnackBar).not.toHaveBeenCalled();
      },
    );

    it('should show "failed" when the check-out gets no answer and reload nothing', async () => {
      await loadUser({ session: runningVisit });

      store.checkOutUser({ userId: 'user-1' });
      trigger();
      expectPut('/workshop-usages/user-1/check-out').error(new ProgressEvent('error'), { status: 0 });
      await settle();

      expect(store.checkOutResult()).toBe('failed');
      expect(openSnackBar).not.toHaveBeenCalled();

      store.clearCheckOutResult();
      expect(store.checkOutResult()).toBeNull();
    });
  });

  it.each([
    ['pause', 'pauseToolCertification'],
    ['reactivate', 'reactivateToolCertification'],
    ['revoke', 'revokeToolCertification'],
  ] as const)('should %s a certification and only reload the certifications', async (action, method) => {
    await loadUser();

    store[method]({ userId: 'user-1', toolId: 'tool-1' });
    trigger();
    httpMock
      .expectOne(
        (req) =>
          req.method === 'PUT' && req.url === `${api}/tool-certifications/customers/user-1/tools/tool-1/${action}`,
      )
      .flush(null);
    trigger();

    expectCertifications().flush([]);
    await settle();
    expect(store.toolCertifications()).toEqual([]);
    expectSuccessMessage(`shared.messages.${method}`);
  });

  it('should reload the assignment every 2 seconds while the tag is waiting, without showing a load', async () => {
    // only the interval of the poll – whenStable needs real timeouts
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const waiting = { ...assignment, status: RfidTagAssignmentStatus.WaitingForAssignment, rfidTagId: null };
    await loadUser({ assignments: [waiting] });
    TestBed.runInInjectionContext(() => store.pollRfidTagAssignment(store.isWaitingForRfidTag));
    trigger();

    // the next tick of the poll, without depending on the exact milliseconds of the fake clock
    vi.advanceTimersToNextTimer();
    trigger();
    const reload = expectAssignment();
    expect(store.isLoading()).toBe(false);
    reload.flush([assignment]);
    await settle();
    trigger();

    // assigned: the poll has stopped
    expect(store.isWaitingForRfidTag()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    httpMock.expectNone(() => true);
  });

  it('should only reload the certifications after deleting one', async () => {
    await loadUser();

    store.deleteToolCertification({ userId: 'user-1', toolId: 'tool-1' });
    trigger();
    httpMock
      .expectOne(
        (req) => req.method === 'DELETE' && req.url === `${api}/tool-certifications/customers/user-1/tools/tool-1`,
      )
      .flush(null);
    trigger();

    expectCertifications().flush([]);
    await settle();
    expect(store.toolCertifications()).toEqual([]);
    expectSuccessMessage('shared.messages.deleteToolCertification');
  });

  it('should expose a load error for a session that does not match the schema', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await loadUser({ session: { ...session, startTime: 'heute' } });

    expect(store.hasLoadError()).toBe(true);
    expect(store.openSession()).toBeNull();
  });

  it('should expose a load error', async () => {
    store.setUserId('user-1');
    trigger();
    expectUser().flush('not found', { status: 404, statusText: 'Not Found' });
    expectAssignment().flush([]);
    expectSession().flush(null);
    expectCertifications().flush([]);
    expectTools().flush([]);
    expectUsers().flush([]);
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.user()).toBeNull();
  });
});
