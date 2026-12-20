import { computed, inject, inputBinding, outputBinding, Service } from '@angular/core';

import { MatDialog } from '@angular/material/dialog';

import { CloseSessionDialogService } from '../../../shared/dialogs/close-session-dialog/close-session-dialog.service';
import { DIALOG_WIDTH, FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { RfidTagAssignmentStatus } from '../../../shared/models/rfid-tag-assignment-status';
import { AssignRfidTagDialogComponent } from '../../components/assign-rfid-tag-dialog/assign-rfid-tag-dialog.component';
import { CheckInDialogState } from '../../components/check-in-dialog/check-in-dialog-modal.component';
import { CheckInDialogService } from '../../components/check-in-dialog/check-in-dialog.service';
import { CheckOutDialogState } from '../../components/check-out-dialog/check-out-dialog-modal.component';
import { CheckOutDialogService } from '../../components/check-out-dialog/check-out-dialog.service';
import { DeleteUserDialogService } from '../../components/delete-user-dialog/delete-user-dialog.service';
import {
  UpdateUserDialogData,
  UpdateUserFormComponent,
} from '../../components/update-user-form/update-user-form.component';
import { AssignRfidTagCommand, CancelRfidTagAssignmentCommand } from '../../rfid-tag-assignment.model';
import { DeleteUserCommand, UpdateUserCommand } from '../../user.model';
import {
  CheckInResult,
  CheckInUserCommand,
  CheckOutResult,
  CheckOutUserCommand,
  CloseWorkshopSessionCommand,
} from '../../workshop-session.model';
import { UserDetailStore } from './user-detail.store';

@Service({ autoProvided: false })
export class UserDetailDialogsService {
  private readonly dialog = inject(MatDialog);
  private readonly closeSessionDialog = inject(CloseSessionDialogService);
  private readonly checkInDialog = inject(CheckInDialogService);
  private readonly checkOutDialog = inject(CheckOutDialogService);
  private readonly deleteUserDialog = inject(DeleteUserDialogService);
  private readonly store = inject(UserDetailStore);

  editUser(): void {
    const user = this.store.user();
    if (!user) return;

    this.dialog
      .open<UpdateUserFormComponent, UpdateUserDialogData, UpdateUserCommand>(UpdateUserFormComponent, {
        ...FORM_DIALOG_CONFIG,
        minWidth: DIALOG_WIDTH.medium,
        data: { user },
      })
      .afterClosed()
      .subscribe((command) => {
        if (command) {
          this.store.updateUser(command);
        }
      });
  }

  // stays open while the tag is requested and held to the reader: the dialog follows the assignment of the store
  assignRfidTag(): void {
    const user = this.store.user();
    if (!user) return;

    this.dialog.open<AssignRfidTagDialogComponent, void, void>(AssignRfidTagDialogComponent, {
      ...FORM_DIALOG_CONFIG,
      minWidth: DIALOG_WIDTH.medium,
      bindings: [
        inputBinding('userId', () => user.id),
        inputBinding('userName', () => `${user.firstName} ${user.lastName}`),
        inputBinding('rfidTagAssignment', this.store.rfidTagAssignment),
        inputBinding('requestPending', this.store.assignRfidTag.isPending),
        inputBinding('cancelPending', this.store.cancelRfidTagAssignment.isPending),
        outputBinding<AssignRfidTagCommand>('assignmentRequested', (command) => this.store.assignRfidTag(command)),
        outputBinding<CancelRfidTagAssignmentCommand>('rfidTagAssignmentCancelled', (command) =>
          this.store.cancelRfidTagAssignment(command),
        ),
      ],
    });
  }

  closeWorkshopSession(): void {
    const user = this.store.user();
    if (!user) return;

    this.closeSessionDialog.open(user.id, `${user.firstName} ${user.lastName}`).subscribe((confirmed) => {
      if (confirmed) {
        const command: CloseWorkshopSessionCommand = { userId: user.id };
        this.store.closeWorkshopSession(command);
      } else {
        // the dialog loaded the session itself and may have shown a newer state than the page
        this.store.reloadOpenSession();
      }
    });
  }

  // stays open while the check-in runs: the dialog follows the request of the store and closes once it has succeeded
  checkInUser(): void {
    const user = this.store.user();
    if (!user) return;

    this.store.clearCheckInResult();
    const command: CheckInUserCommand = { userId: user.id };
    this.checkInDialog.open(
      { userName: `${user.firstName} ${user.lastName}`, openSessionStart: this.store.openSession()?.startTime ?? null },
      computed(() => toCheckInDialogState(this.store.checkInUser.isPending(), this.store.checkInResult())),
      () => this.store.checkInUser(command),
    );
  }

  // like the check-in; the dialog loads the session itself for the tools the check-out switches off
  checkOutUser(): void {
    const user = this.store.user();
    if (!user) return;

    this.store.clearCheckOutResult();
    const command: CheckOutUserCommand = { userId: user.id };
    this.checkOutDialog
      .open(
        user.id,
        `${user.firstName} ${user.lastName}`,
        computed(() => toCheckOutDialogState(this.store.checkOutUser.isPending(), this.store.checkOutResult())),
        () => this.store.checkOutUser(command),
      )
      .subscribe((checkedOut) => {
        // the dialog may have shown a newer state than the page; after the check-out the store has reloaded already
        if (!checkedOut) this.store.reloadOpenSession();
      });
  }

  // offered only without an open session (C-5) – the danger zone explains it otherwise
  deleteUser(): void {
    const user = this.store.user();
    if (!user) return;

    this.deleteUserDialog
      .open({
        userName: `${user.firstName} ${user.lastName}`,
        hasRfidTag: this.store.rfidTagAssignment()?.status === RfidTagAssignmentStatus.Assigned,
        hasOpenSession: false,
      })
      .subscribe((confirmed) => {
        if (confirmed) {
          const command: DeleteUserCommand = { userId: user.id };
          this.store.deleteUser(command);
        }
      });
  }
}

// ----------------------------------------------------------------------------
// mappers

function toCheckInDialogState(isPending: boolean, result: CheckInResult | null): CheckInDialogState {
  return isPending ? 'saving' : (result ?? 'confirm');
}

function toCheckOutDialogState(isPending: boolean, result: CheckOutResult | null): CheckOutDialogState {
  return isPending ? 'saving' : (result ?? 'confirm');
}
