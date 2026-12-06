import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatSnackBar } from '@angular/material/snack-bar';

import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';

import { environment } from '../../environments/environment';
import { customerFixture } from '../shared/api/customers/customer.api-fixtures';
import { RfidTagAssignmentApiModel } from '../shared/api/rfid-tag-assignments/rfid-tag-assignment.api-model';
import { workshopSessionFixture } from '../shared/api/workshop-sessions/workshop-session.api-fixtures';
import { RfidTagAssignmentStatus } from '../shared/models/rfid-tag-assignment-status';
import { RfidTagAssignmentType } from '../shared/models/rfid-tag-assignment-type';
import { toUser } from './user.mapper';
import { CreateUserCommand } from './user.model';
import { UsersStore } from './users.store';

describe('UsersStore', () => {
  const apiUrl = `${environment.apiBaseUrl}/api/v1`;
  const url = `${apiUrl}/customers`;
  const users = [customerFixture()];
  const assignment: RfidTagAssignmentApiModel = {
    id: 'assignment-1',
    customerId: 'user-1',
    assignmentType: RfidTagAssignmentType.Fixed,
    status: RfidTagAssignmentStatus.Assigned,
    rfidTagId: '04A31F9C',
    assignmentDate: '2026-01-02T10:00:00Z',
  };

  let store: InstanceType<typeof UsersStore>;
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
    store = TestBed.inject(UsersStore);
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

  const expectAssignments = (): TestRequest => httpMock.expectOne(`${apiUrl}/rfid-tag-assignments`);
  const expectActiveUsers = (): TestRequest => httpMock.expectOne(`${apiUrl}/dashboard/active-users`);

  async function load(): Promise<void> {
    trigger();
    expectLoad().flush(users);
    expectAssignments().flush([assignment]);
    expectActiveUsers().flush([
      { customerId: 'user-1', firstName: 'Max', lastName: 'Mustermann', entryTime: '2026-01-03T09:00:00Z' },
    ]);
    await settle();
  }

  it('should load all users with their tag and presence on first use', async () => {
    await load();

    expect(store.users()).toEqual([
      {
        ...toUser(users[0]),
        rfidTag: { assignmentType: RfidTagAssignmentType.Fixed, rfidTagId: '04A31F9C' },
        inWorkshop: true,
      },
    ]);
    expect(store.isLoading()).toBe(false);
  });

  it('should reload users, tags and presence on request', async () => {
    await load();

    store.reloadUsers();
    trigger();
    expectLoad().flush(users);
    expectAssignments().flush([]);
    expectActiveUsers().flush([]);
    await settle();

    expect(store.users()[0]).toMatchObject({ rfidTag: null, inWorkshop: false });
  });

  describe('canDeleteUser', () => {
    const expectOpenSession = (): TestRequest => httpMock.expectOne(`${apiUrl}/workshop-sessions/user-1/open`);

    it('should not allow it with an open session', async () => {
      const canDelete = firstValueFrom(store.canDeleteUser('user-1'));
      expectOpenSession().flush(workshopSessionFixture());

      expect(await canDelete).toBe(false);
    });

    it('should allow it without an open session', async () => {
      const canDelete = firstValueFrom(store.canDeleteUser('user-1'));
      expectOpenSession().flush(null);

      expect(await canDelete).toBe(true);
    });
  });

  it('should send the date of birth as ISO date and reload the users after creating one', async () => {
    await load();

    const command: CreateUserCommand = {
      firstName: 'Erika',
      lastName: 'Musterfrau',
      dateOfBirth: new Date(1990, 0, 31),
      clubMember: false,
      email: 'erika@example.org',
      addressLine1: 'Hauptstraße 1',
      postalCode: '12345',
      city: 'Berlin',
      country: 'Deutschland',
    };
    store.createUser(command);
    trigger();
    const create = httpMock.expectOne((req) => req.method === 'POST' && req.url === url);
    expect(create.request.body).toEqual({ ...command, dateOfBirth: '1990-01-31', phone: null, addressLine2: null });
    create.flush({});
    trigger();

    expectLoad().flush([...users, customerFixture({ id: 'user-2' })]);
    await settle();
    expect(store.users()).toHaveLength(2);
    expectSuccessMessage('users.messages.createUser', { name: 'Erika Musterfrau' });
  });

  it('should reload the users after deleting one and name the deleted user', async () => {
    await load();

    store.deleteUser({ userId: 'user-1' });
    trigger();
    httpMock.expectOne({ method: 'DELETE', url: `${url}/user-1` }).flush(null);
    trigger();

    expectLoad().flush([]);
    await settle();
    expect(store.users()).toEqual([]);
    expectSuccessMessage('users.messages.deleteUser', { name: 'Max Mustermann' });
  });

  it('should show no success message when deleting fails', async () => {
    await load();

    store.deleteUser({ userId: 'user-1' });
    trigger();
    httpMock
      .expectOne({ method: 'DELETE', url: `${url}/user-1` })
      .flush({ code: 'CUSTOMER_HAS_OPEN_WORKSHOP_SESSION' }, { status: 409, statusText: 'Conflict' });
    await settle();

    expect(openSnackBar).not.toHaveBeenCalled();
  });

  it('should expose a load error for a response that does not match the schema', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    trigger();
    expectLoad().flush([{ id: 'id-1' }]);
    expectAssignments().flush([]);
    expectActiveUsers().flush([]);
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.users()).toEqual([]);
  });

  it('should expose a load error', async () => {
    trigger();
    expectLoad().flush('boom', { status: 500, statusText: 'Server Error' });
    expectAssignments().flush([]);
    expectActiveUsers().flush([]);
    await settle();

    expect(store.hasLoadError()).toBe(true);
    expect(store.users()).toEqual([]);
  });
});
