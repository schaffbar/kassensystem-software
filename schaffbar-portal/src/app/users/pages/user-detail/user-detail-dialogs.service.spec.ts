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
import { AssignRfidTagDialogComponent } from '../../components/assign-rfid-tag-dialog/assign-rfid-tag-dialog.component';
import { DeleteUserDialogService } from '../../components/delete-user-dialog/delete-user-dialog.service';
import { UpdateUserFormComponent } from '../../components/update-user-form/update-user-form.component';
import { RfidTagAssignment } from '../../rfid-tag-assignment.model';
import { UpdateUserCommand, User } from '../../user.model';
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
  };
  let openDialog: Mock;
  let openCloseSession: Mock;
  let openDeleteUser: Mock;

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
    };
    openDialog = vi.fn();
    openCloseSession = vi.fn();
    openDeleteUser = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        UserDetailDialogsService,
        { provide: UserDetailStore, useValue: storeMock },
        { provide: MatDialog, useValue: { open: openDialog } },
        { provide: CloseSessionDialogService, useValue: { open: openCloseSession } },
        { provide: DeleteUserDialogService, useValue: { open: openDeleteUser } },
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

  it('should open nothing before the user is loaded', () => {
    storeMock.user.set(null);

    service.editUser();
    service.closeWorkshopSession();
    service.deleteUser();

    expect(openDialog).not.toHaveBeenCalled();
    expect(openCloseSession).not.toHaveBeenCalled();
    expect(openDeleteUser).not.toHaveBeenCalled();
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
