import { provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { CloseSessionDialogService } from '../../../shared/dialogs/close-session-dialog/close-session-dialog.service';
import { FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { AgeGroup } from '../../../shared/models/age-group';
import { RfidTagAssignmentStatus } from '../../../shared/models/rfid-tag-assignment-status';
import { RfidTagAssignmentType } from '../../../shared/models/rfid-tag-assignment-type';
import { WorkshopSessionStatus } from '../../../shared/models/workshop-session-status';
import { AssignRfidTagDialogComponent } from '../../components/assign-rfid-tag-dialog/assign-rfid-tag-dialog.component';
import { CheckInDialogService } from '../../components/check-in-dialog/check-in-dialog.service';
import { CheckOutDialogService } from '../../components/check-out-dialog/check-out-dialog.service';
import { DeleteUserDialogService } from '../../components/delete-user-dialog/delete-user-dialog.service';
import { UpdateUserFormComponent } from '../../components/update-user-form/update-user-form.component';
import { RfidTagAssignment } from '../../rfid-tag-assignment.model';
import { UpdateUserCommand, User } from '../../user.model';
import { CheckInResult, CheckOutResult, WorkshopSession } from '../../workshop-session.model';
import { UserDetailDialogsService } from './user-detail-dialogs.service';
import { UserDetailStore } from './user-detail.store';

const user: User = {
  id: 'user-1',
  firstName: 'Max',
  lastName: 'Mustermann',
  dateOfBirth: new Date(1990, 0, 31),
  ageGroup: AgeGroup.Adult,
  clubMember: false,
  email: 'max@example.org',
  phone: null,
  address: { addressLine1: 'Hauptstraße 1', addressLine2: null, postalCode: '12345', city: 'Berlin', country: 'D' },
  createdAt: new Date(2026, 0, 1),
  updatedAt: new Date(2026, 0, 1),
};

describe('UserDetailDialogsService', () => {
  let service: UserDetailDialogsService;
  let storeMock: {
    user: WritableSignal<User | null>;
    rfidTagAssignment: WritableSignal<RfidTagAssignment | null>;
    updateUser: Mock;
    assignRfidTag: Mock & { isPending: WritableSignal<boolean> };
    cancelRfidTagAssignment: Mock & { isPending: WritableSignal<boolean> };
    closeWorkshopSession: Mock;
    reloadOpenSession: Mock;
    deleteUser: Mock;
    openSession: WritableSignal<WorkshopSession | null>;
    checkInResult: WritableSignal<CheckInResult | null>;
    checkOutResult: WritableSignal<CheckOutResult | null>;
    checkInUser: Mock & { isPending: WritableSignal<boolean> };
    checkOutUser: Mock & { isPending: WritableSignal<boolean> };
    clearCheckInResult: Mock;
    clearCheckOutResult: Mock;
  };
  let openDialog: Mock;
  let openCloseSession: Mock;
  let openDeleteUser: Mock;
  let openCheckIn: Mock;
  let openCheckOut: Mock;

  beforeEach(() => {
    storeMock = {
      user: signal<User | null>(user),
      rfidTagAssignment: signal<RfidTagAssignment | null>(null),
      updateUser: vi.fn(),
      assignRfidTag: Object.assign(vi.fn(), { isPending: signal(false) }),
      cancelRfidTagAssignment: Object.assign(vi.fn(), { isPending: signal(false) }),
      closeWorkshopSession: vi.fn(),
      reloadOpenSession: vi.fn(),
      deleteUser: vi.fn(),
      openSession: signal<WorkshopSession | null>(null),
      checkInResult: signal<CheckInResult | null>(null),
      checkOutResult: signal<CheckOutResult | null>(null),
      checkInUser: Object.assign(vi.fn(), { isPending: signal(false) }),
      checkOutUser: Object.assign(vi.fn(), { isPending: signal(false) }),
      clearCheckInResult: vi.fn(),
      clearCheckOutResult: vi.fn(),
    };
    openDialog = vi.fn();
    openCloseSession = vi.fn();
    openDeleteUser = vi.fn();
    openCheckIn = vi.fn();
    openCheckOut = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        UserDetailDialogsService,
        { provide: UserDetailStore, useValue: storeMock },
        { provide: MatDialog, useValue: { open: openDialog } },
        { provide: CloseSessionDialogService, useValue: { open: openCloseSession } },
        { provide: DeleteUserDialogService, useValue: { open: openDeleteUser } },
        { provide: CheckInDialogService, useValue: { open: openCheckIn } },
        { provide: CheckOutDialogService, useValue: { open: openCheckOut } },
      ],
    });
    service = TestBed.inject(UserDetailDialogsService);
  });

  it('should edit the user in the form dialog and save the command', () => {
    const command = { userId: 'user-1', firstName: 'Moritz' } as UpdateUserCommand;
    openDialog.mockReturnValue({ afterClosed: () => of(command) });

    service.editUser();

    expect(openDialog).toHaveBeenCalledWith(
      UpdateUserFormComponent,
      expect.objectContaining({ ...FORM_DIALOG_CONFIG, data: { user } }),
    );
    expect(storeMock.updateUser).toHaveBeenCalledExactlyOnceWith(command);
  });

  it('should save nothing when editing is cancelled', () => {
    openDialog.mockReturnValue({ afterClosed: () => of(undefined) });

    service.editUser();

    expect(storeMock.updateUser).not.toHaveBeenCalled();
  });

  it('should close the session after confirmation', () => {
    openCloseSession.mockReturnValue(of(true));

    service.closeWorkshopSession();

    expect(openCloseSession).toHaveBeenCalledWith('user-1', 'Max Mustermann');
    expect(storeMock.closeWorkshopSession).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1' });
  });

  it('should reload the session when closing is cancelled – the dialog may have shown a newer state', () => {
    openCloseSession.mockReturnValue(of(false));

    service.closeWorkshopSession();

    expect(storeMock.closeWorkshopSession).not.toHaveBeenCalled();
    expect(storeMock.reloadOpenSession).toHaveBeenCalledTimes(1);
  });

  it('should delete the user after confirmation', () => {
    openDeleteUser.mockReturnValue(of(true));

    service.deleteUser();

    expect(openDeleteUser).toHaveBeenCalledExactlyOnceWith({
      userName: 'Max Mustermann',
      hasRfidTag: false,
      hasOpenSession: false,
    });
    expect(storeMock.deleteUser).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1' });
  });

  it('should name the assigned tag', () => {
    storeMock.rfidTagAssignment.set({
      id: 'assignment-1',
      customerId: 'user-1',
      rfidTagId: '04A31F9C',
      assignmentType: RfidTagAssignmentType.Fixed,
      status: RfidTagAssignmentStatus.Assigned,
      assignmentDate: new Date(2026, 0, 1),
    });
    openDeleteUser.mockReturnValue(of(false));

    service.deleteUser();

    expect(openDeleteUser).toHaveBeenCalledWith(expect.objectContaining({ hasRfidTag: true }));
  });

  it('should not name a tag the user only waits for', () => {
    storeMock.rfidTagAssignment.set({
      id: 'assignment-1',
      customerId: 'user-1',
      rfidTagId: null,
      assignmentType: RfidTagAssignmentType.Temporary,
      status: RfidTagAssignmentStatus.WaitingForAssignment,
      assignmentDate: null,
    });
    openDeleteUser.mockReturnValue(of(false));

    service.deleteUser();

    expect(openDeleteUser).toHaveBeenCalledWith(expect.objectContaining({ hasRfidTag: false }));
  });

  it('should not delete the user without confirmation', () => {
    openDeleteUser.mockReturnValue(of(false));

    service.deleteUser();

    expect(storeMock.deleteUser).not.toHaveBeenCalled();
  });

  describe('check-in', () => {
    it('should clear the last result and open the dialog with the name – a new session without one', () => {
      service.checkInUser();

      expect(storeMock.clearCheckInResult).toHaveBeenCalledTimes(1);
      expect(openCheckIn).toHaveBeenCalledExactlyOnceWith(
        { userName: 'Max Mustermann', openSessionStart: null },
        expect.any(Function),
        expect.any(Function),
      );
    });

    it('should name the start of the open session the visit joins (WU-4)', () => {
      const startTime = new Date(2026, 10, 9, 9, 30);
      storeMock.openSession.set({
        id: 'session-1',
        customerId: 'user-1',
        startTime,
        closeTime: null,
        status: WorkshopSessionStatus.Open,
        workshopUsages: [{ id: 'w-1', entryTime: startTime, exitTime: startTime, durationInMinutes: 0, unitsUsed: 0 }],
        totalWorkshopDurationInMinutes: 0,
        totalWorkshopUnits: 0,
        toolUsageSummaries: [],
      });

      service.checkInUser();

      expect(openCheckIn.mock.calls[0][0]).toEqual({ userName: 'Max Mustermann', openSessionStart: startTime });
    });

    it('should pass the state of the request and check in on confirm', () => {
      service.checkInUser();
      const [, state, checkInConfirmed] = openCheckIn.mock.calls[0];
      expect(state()).toBe('confirm');

      checkInConfirmed();
      expect(storeMock.checkInUser).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1' });

      storeMock.checkInUser.isPending.set(true);
      expect(state()).toBe('saving');
      storeMock.checkInUser.isPending.set(false);
      storeMock.checkInResult.set('alreadyIn');
      expect(state()).toBe('alreadyIn');
      storeMock.checkInResult.set('checkedIn');
      expect(state()).toBe('checkedIn');
    });
  });

  describe('check-out', () => {
    it('should clear the last result, open the dialog for the user and check out on confirm', () => {
      openCheckOut.mockReturnValue(of(true));

      service.checkOutUser();

      expect(storeMock.clearCheckOutResult).toHaveBeenCalledTimes(1);
      const [userId, userName, state, checkOutConfirmed] = openCheckOut.mock.calls[0];
      expect([userId, userName]).toEqual(['user-1', 'Max Mustermann']);
      expect(state()).toBe('confirm');
      checkOutConfirmed();
      expect(storeMock.checkOutUser).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1' });
      storeMock.checkOutUser.isPending.set(true);
      expect(state()).toBe('saving');
      storeMock.checkOutUser.isPending.set(false);
      storeMock.checkOutResult.set('failed');
      expect(state()).toBe('failed');
    });

    it('should not reload after the check-out – the store has already reloaded the session', () => {
      openCheckOut.mockReturnValue(of(true));

      service.checkOutUser();

      expect(storeMock.reloadOpenSession).not.toHaveBeenCalled();
    });

    it('should reload the session when the dialog closes otherwise – it may have shown a newer state', () => {
      openCheckOut.mockReturnValue(of(false));

      service.checkOutUser();

      expect(storeMock.reloadOpenSession).toHaveBeenCalledTimes(1);
    });
  });

  it('should open nothing before the user is loaded', () => {
    storeMock.user.set(null);

    service.editUser();
    service.closeWorkshopSession();
    service.deleteUser();
    service.checkInUser();
    service.checkOutUser();

    expect(openDialog).not.toHaveBeenCalled();
    expect(openCloseSession).not.toHaveBeenCalled();
    expect(openDeleteUser).not.toHaveBeenCalled();
    expect(openCheckIn).not.toHaveBeenCalled();
    expect(openCheckOut).not.toHaveBeenCalled();
  });
});

// the bindings by name – with the real MatDialog, so a renamed input or output fails here
describe('UserDetailDialogsService – RFID tag dialog', () => {
  let storeMock: {
    user: WritableSignal<User | null>;
    rfidTagAssignment: WritableSignal<RfidTagAssignment | null>;
    assignRfidTag: Mock & { isPending: WritableSignal<boolean> };
    cancelRfidTagAssignment: Mock & { isPending: WritableSignal<boolean> };
  };

  const waitingAssignment: RfidTagAssignment = {
    id: 'a-1',
    customerId: 'user-1',
    rfidTagId: null,
    assignmentType: RfidTagAssignmentType.Temporary,
    status: RfidTagAssignmentStatus.WaitingForAssignment,
    assignmentDate: null,
  };

  beforeEach(() => {
    storeMock = {
      user: signal<User | null>(user),
      rfidTagAssignment: signal<RfidTagAssignment | null>(null),
      assignRfidTag: Object.assign(vi.fn(), { isPending: signal(false) }),
      cancelRfidTagAssignment: Object.assign(vi.fn(), { isPending: signal(false) }),
    };

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        UserDetailDialogsService,
        { provide: UserDetailStore, useValue: storeMock },
        { provide: CloseSessionDialogService, useValue: { open: vi.fn() } },
        { provide: DeleteUserDialogService, useValue: { open: vi.fn() } },
        { provide: CheckInDialogService, useValue: { open: vi.fn() } },
        { provide: CheckOutDialogService, useValue: { open: vi.fn() } },
      ],
    });
  });

  afterEach(() => TestBed.inject(MatDialog).closeAll());

  function openDialog(): AssignRfidTagDialogComponent {
    TestBed.inject(UserDetailDialogsService).assignRfidTag();
    TestBed.tick();
    return TestBed.inject(MatDialog).openDialogs[0].componentInstance;
  }

  it('should open the tag dialog as a form dialog', () => {
    const open = vi.spyOn(TestBed.inject(MatDialog), 'open');

    openDialog();

    expect(open).toHaveBeenCalledWith(AssignRfidTagDialogComponent, expect.objectContaining(FORM_DIALOG_CONFIG));
  });

  it('should pass the id and the name of the user', () => {
    const dialog = openDialog();

    expect(dialog.userId()).toBe('user-1');
    expect(dialog.userName()).toBe('Max Mustermann');
  });

  it('should follow the assignment of the store', () => {
    const dialog = openDialog();
    expect(dialog.rfidTagAssignment()).toBeNull();

    storeMock.rfidTagAssignment.set(waitingAssignment);
    TestBed.tick();
    expect(dialog.rfidTagAssignment()).toEqual(waitingAssignment);

    storeMock.rfidTagAssignment.set(null);
    TestBed.tick();
    expect(dialog.rfidTagAssignment()).toBeNull();
  });

  it('should request the tag in the store and pass the pending request to the dialog', () => {
    const dialog = openDialog();
    expect(dialog.requestPending()).toBe(false);

    dialog.assignmentRequested.emit({ userId: 'user-1', assignmentType: RfidTagAssignmentType.Fixed });
    storeMock.assignRfidTag.isPending.set(true);
    TestBed.tick();

    expect(storeMock.assignRfidTag).toHaveBeenCalledExactlyOnceWith({
      userId: 'user-1',
      assignmentType: RfidTagAssignmentType.Fixed,
    });
    expect(dialog.requestPending()).toBe(true);
  });

  it('should cancel the waiting request in the store and pass the pending cancel to the dialog', () => {
    storeMock.rfidTagAssignment.set(waitingAssignment);
    const dialog = openDialog();
    expect(dialog.cancelPending()).toBe(false);

    dialog.rfidTagAssignmentCancelled.emit({ userId: 'user-1' });
    storeMock.cancelRfidTagAssignment.isPending.set(true);
    TestBed.tick();

    expect(storeMock.cancelRfidTagAssignment).toHaveBeenCalledExactlyOnceWith({ userId: 'user-1' });
    expect(dialog.cancelPending()).toBe(true);
  });

  it('should open nothing before the user is loaded', () => {
    storeMock.user.set(null);

    TestBed.inject(UserDetailDialogsService).assignRfidTag();

    expect(TestBed.inject(MatDialog).openDialogs).toHaveLength(0);
  });
});
