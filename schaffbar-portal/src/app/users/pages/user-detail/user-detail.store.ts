import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';

import { patchState, signalMethod, signalStore, withComputed, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { concat, EMPTY, interval, Observable, pipe, switchMap, tap, toArray } from 'rxjs';

import { ROUTE } from '../../../app.routes';
import { CustomersApiService } from '../../../shared/api/customers/customers.api-service';
import { problemCodeOf } from '../../../shared/api/problem-code';
import { RfidTagAssignmentsApiService } from '../../../shared/api/rfid-tag-assignments/rfid-tag-assignments.api-service';
import { ToolCertificationsApiService } from '../../../shared/api/tool-certifications/tool-certifications.api-service';
import { ToolsApiService } from '../../../shared/api/tools/tools.api-service';
import { WorkshopSessionsApiService } from '../../../shared/api/workshop-sessions/workshop-sessions.api-service';
import { WorkshopUsagesApiService } from '../../../shared/api/workshop-usages/workshop-usages.api-service';
import { mutation } from '../../../shared/state/mutation';
import { toRequestRfidTagAssignmentRequest, toRfidTagAssignment } from '../../rfid-tag-assignment.mapper';
import {
  AssignRfidTagCommand,
  CancelRfidTagAssignmentCommand,
  isWaitingForRfidTag,
  UnassignRfidTagCommand,
} from '../../rfid-tag-assignment.model';
import { toToolCertification } from '../../tool-certification.mapper';
import {
  DeleteToolCertificationCommand,
  PauseToolCertificationCommand,
  ReactivateToolCertificationCommand,
  RevokeToolCertificationCommand,
} from '../../tool-certification.model';
import { toTool } from '../../tool.mapper';
import {
  toUpdateCustomerAddressRequest,
  toUpdateCustomerContactRequest,
  toUpdateCustomerRequest,
  toUser,
} from '../../user.mapper';
import {
  DeleteUserCommand,
  hasAddressChanged,
  hasContactChanged,
  hasPersonChanged,
  UpdateUserCommand,
  User,
} from '../../user.model';
import { toWorkshopSession } from '../../workshop-session.mapper';
import {
  canCheckIn,
  canCheckOut,
  canCloseWorkshopSession,
  CheckInResult,
  CheckInUserCommand,
  CheckOutResult,
  CheckOutUserCommand,
  CloseWorkshopSessionCommand,
  toFailedCheckInResult,
  toFailedCheckOutResult,
} from '../../workshop-session.model';

// how often a requested tag is checked while it waits at the counter
const RFID_TAG_POLL_INTERVAL_MS = 3000;

interface UserDetailState {
  userId: string | null;
  // the result of the last check-in / check-out in the portal, shown by the open dialog – null before its request
  checkInResult: CheckInResult | null;
  checkOutResult: CheckOutResult | null;
}

export const UserDetailStore = signalStore(
  withState<UserDetailState>({ userId: null, checkInResult: null, checkOutResult: null }),
  withProps((store) => {
    const customersApi = inject(CustomersApiService);
    const rfidTagAssignmentsApi = inject(RfidTagAssignmentsApiService);
    const workshopSessionsApi = inject(WorkshopSessionsApiService);
    const toolCertificationsApi = inject(ToolCertificationsApiService);
    return {
      _customersApi: customersApi,
      _rfidTagAssignmentsApi: rfidTagAssignmentsApi,
      _workshopSessionsApi: workshopSessionsApi,
      _workshopUsagesApi: inject(WorkshopUsagesApiService),
      _toolCertificationsApi: toolCertificationsApi,
      _router: inject(Router),
      _userResource: customersApi.customerResource(store.userId),
      _assignmentResource: rfidTagAssignmentsApi.currentRfidTagAssignmentResource(store.userId),
      _openSessionResource: workshopSessionsApi.openWorkshopSessionResource(store.userId),
      _certificationsResource: toolCertificationsApi.toolCertificationsByCustomerResource(store.userId),
      // names and areas of the tools, names of the instructors
      _toolsResource: inject(ToolsApiService).toolsResource(),
      _usersResource: customersApi.customersResource(),
    };
  }),
  withComputed(
    ({
      _userResource,
      _assignmentResource,
      _openSessionResource,
      _certificationsResource,
      _toolsResource,
      _usersResource,
    }) => {
      const resources = [_userResource, _openSessionResource, _certificationsResource, _toolsResource, _usersResource];
      return {
        // hasValue() stays true while reloading, so the page keeps showing the data instead of flickering
        user: computed(() => (_userResource.hasValue() ? toUser(_userResource.value()) : null)),
        rfidTagAssignment: computed(() => {
          const assignment = _assignmentResource.hasValue() ? _assignmentResource.value() : null;
          return assignment ? toRfidTagAssignment(assignment) : null;
        }),
        openSession: computed(() => {
          const session = _openSessionResource.hasValue() ? _openSessionResource.value() : null;
          return session ? toWorkshopSession(session) : null;
        }),
        toolCertifications: computed(() =>
          _certificationsResource.hasValue() ? _certificationsResource.value().map(toToolCertification) : [],
        ),
        tools: computed(() => (_toolsResource.hasValue() ? _toolsResource.value().map(toTool) : [])),
        userNames: computed(
          () =>
            new Map(
              (_usersResource.hasValue() ? _usersResource.value() : []).map((user) => [
                user.id,
                `${user.firstName} ${user.lastName}`,
              ]),
            ),
        ),
        // only the first load of the assignment – it is reloaded every few seconds while a tag is requested, the
        // progress bar would flicker
        isLoading: computed(
          () => resources.some((resource) => resource.isLoading()) || _assignmentResource.status() === 'loading',
        ),
        hasLoadError: computed(() => [...resources, _assignmentResource].some((resource) => !!resource.error())),
      };
    },
  ),
  withComputed(({ _openSessionResource, openSession, rfidTagAssignment }) => ({
    canCloseWorkshopSession: computed(() => {
      const session = openSession();
      return !!session && canCloseWorkshopSession(session);
    }),
    // neither while the session is not known – before its first load or after a load error
    canCheckIn: computed(() => _openSessionResource.hasValue() && canCheckIn(openSession())),
    canCheckOut: computed(() => _openSessionResource.hasValue() && canCheckOut(openSession())),
    // a user with an open session is not deleted – the session still has to be closed and paid
    canDeleteUser: computed(() => !openSession()),
    isWaitingForRfidTag: computed(() => isWaitingForRfidTag(rfidTagAssignment())),
  })),
  withMethods((store) => ({
    setUserId: signalMethod<string>((userId) => {
      patchState(store, { userId });
    }),
    reloadOpenSession(): void {
      store._openSessionResource.reload();
    },
    // before the dialog opens – it must not show the result of an earlier one
    clearCheckInResult(): void {
      patchState(store, { checkInResult: null });
    },
    clearCheckOutResult(): void {
      patchState(store, { checkOutResult: null });
    },
    reloadUser(): void {
      store._userResource.reload();
      store._assignmentResource.reload();
      store._openSessionResource.reload();
      store._certificationsResource.reload();
      store._toolsResource.reload();
      store._usersResource.reload();
    },
    // reloads the assignment every few seconds while `waiting` is true – the page shows the tag as soon as it has been
    // held to the reader at the counter
    pollRfidTagAssignment: rxMethod<boolean>(
      pipe(
        switchMap((waiting) =>
          waiting ? interval(RFID_TAG_POLL_INTERVAL_MS).pipe(tap(() => store._assignmentResource.reload())) : EMPTY,
        ),
      ),
    ),
  })),
  // mutations of the user
  withMethods((store) => ({
    updateUser: mutation<UpdateUserCommand>({
      request: (command) => concat(...updateUserRequests(store, command)).pipe(toArray()),
      onSuccess: () => store._userResource.reload(),
      successMessage: (command) => ({
        key: 'users.messages.updateUser',
        params: { name: `${command.firstName} ${command.lastName}` },
      }),
    }),
    deleteUser: mutation<DeleteUserCommand>({
      request: (command) => store._customersApi.deleteCustomer(command.userId),
      onSuccess: () => void store._router.navigate([ROUTE.USERS]),
      successMessage: () => {
        const user = store.user();
        return { key: 'users.messages.deleteUser', params: { name: user ? `${user.firstName} ${user.lastName}` : '' } };
      },
    }),
  })),
  // mutations of the RFID tag assignment – reload the assignment on success
  withMethods((store) => ({
    assignRfidTag: mutation<AssignRfidTagCommand>({
      request: (command) =>
        store._rfidTagAssignmentsApi.requestRfidTagAssignment(toRequestRfidTagAssignmentRequest(command)),
      onSuccess: () => store._assignmentResource.reload(),
    }),
    unassignRfidTag: mutation<UnassignRfidTagCommand>({
      request: (command) => store._rfidTagAssignmentsApi.unassignRfidTag(command.userId),
      onSuccess: () => store._assignmentResource.reload(),
      successMessage: () => ({ key: 'users.messages.unassignRfidTag' }),
    }),
    cancelRfidTagAssignment: mutation<CancelRfidTagAssignmentCommand>({
      request: (command) => store._rfidTagAssignmentsApi.cancelRfidTagAssignment(command.userId),
      onSuccess: () => store._assignmentResource.reload(),
      // the request is gone or the tag was just assigned (409) – show that now instead of a cancel that fails again
      // until the next poll
      onError: () => store._assignmentResource.reload(),
    }),
  })),
  // mutations of the open session – reload the session on success
  withMethods((store) => ({
    closeWorkshopSession: mutation<CloseWorkshopSessionCommand>({
      request: (command) => store._workshopSessionsApi.closeWorkshopSession(command.userId),
      onSuccess: () => store._openSessionResource.reload(),
      successMessage: () => ({ key: 'users.messages.closeWorkshopSession' }),
    }),
    // the dialog stays open and shows the result; its request has no snackbar of the error interceptor
    checkInUser: mutation<CheckInUserCommand>({
      request: (command) => store._workshopUsagesApi.checkInCustomer(command.userId),
      onSuccess: () => {
        patchState(store, { checkInResult: 'checkedIn' });
        store._openSessionResource.reload();
      },
      onError: (error) => {
        const checkInResult = toFailedCheckInResult(problemCodeOf(error));
        patchState(store, { checkInResult });
        // checked in at the gate since the page was loaded – the page shows that now
        if (checkInResult === 'alreadyIn') store._openSessionResource.reload();
      },
      successMessage: () => ({ key: 'users.messages.checkInUser', params: { name: userName(store.user()) } }),
    }),
    checkOutUser: mutation<CheckOutUserCommand>({
      request: (command) => store._workshopUsagesApi.checkOutCustomer(command.userId),
      onSuccess: () => {
        patchState(store, { checkOutResult: 'checkedOut' });
        store._openSessionResource.reload();
      },
      onError: (error) => {
        const checkOutResult = toFailedCheckOutResult(problemCodeOf(error));
        patchState(store, { checkOutResult });
        // checked out at the gate (or the session closed) since the page was loaded – the page shows that now
        if (checkOutResult === 'alreadyOut') store._openSessionResource.reload();
      },
      successMessage: () => ({ key: 'users.messages.checkOutUser', params: { name: userName(store.user()) } }),
    }),
  })),
  // mutations of the certifications – reload the certifications on success
  withMethods((store) => ({
    pauseToolCertification: mutation<PauseToolCertificationCommand>({
      request: (command) => store._toolCertificationsApi.pauseToolCertification(command.userId, command.toolId),
      onSuccess: () => store._certificationsResource.reload(),
      successMessage: () => ({ key: 'shared.messages.pauseToolCertification' }),
    }),
    reactivateToolCertification: mutation<ReactivateToolCertificationCommand>({
      request: (command) => store._toolCertificationsApi.reactivateToolCertification(command.userId, command.toolId),
      onSuccess: () => store._certificationsResource.reload(),
      successMessage: () => ({ key: 'shared.messages.reactivateToolCertification' }),
    }),
    revokeToolCertification: mutation<RevokeToolCertificationCommand>({
      request: (command) => store._toolCertificationsApi.revokeToolCertification(command.userId, command.toolId),
      onSuccess: () => store._certificationsResource.reload(),
      successMessage: () => ({ key: 'shared.messages.revokeToolCertification' }),
    }),
    deleteToolCertification: mutation<DeleteToolCertificationCommand>({
      request: (command) => store._toolCertificationsApi.deleteToolCertification(command.userId, command.toolId),
      onSuccess: () => store._certificationsResource.reload(),
      successMessage: () => ({ key: 'shared.messages.deleteToolCertification' }),
    }),
  })),
);

// ----------------------------------------------------------------------------
// helper

function userName(user: User | null): string {
  return user ? `${user.firstName} ${user.lastName}` : '';
}

// one request per changed part, one after the other – person, contact and address are three endpoints
function updateUserRequests(
  store: { user: () => User | null; _customersApi: CustomersApiService },
  command: UpdateUserCommand,
): Observable<void>[] {
  const user = store.user();
  const api = store._customersApi;
  const requests: Observable<void>[] = [];
  if (!user || hasPersonChanged(user, command)) {
    requests.push(api.updateCustomer(command.userId, toUpdateCustomerRequest(command)));
  }
  if (!user || hasContactChanged(user, command)) {
    requests.push(api.updateCustomerContact(command.userId, toUpdateCustomerContactRequest(command)));
  }
  if (!user || hasAddressChanged(user, command)) {
    requests.push(api.updateCustomerAddress(command.userId, toUpdateCustomerAddressRequest(command)));
  }
  return requests;
}
