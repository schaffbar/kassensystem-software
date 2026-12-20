import { provideZonelessChangeDetection, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';

import { MatDialog } from '@angular/material/dialog';

import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { FORM_DIALOG_CONFIG } from '../../../shared/dialogs/dialog-constants';
import { RfidReaderType } from '../../../shared/models/rfid-reader-type';
import { DeleteRfidReaderDialogService } from '../../components/delete-rfid-reader-dialog/delete-rfid-reader-dialog.service';
import { RfidReaderDetailInfoComponent } from '../../components/rfid-reader-detail-info/rfid-reader-detail-info.component';
import { RfidReaderDetailTypeComponent } from '../../components/rfid-reader-detail-type/rfid-reader-detail-type.component';
import { UpdateRfidReaderFormComponent } from '../../components/update-rfid-reader-form/update-rfid-reader-form.component';
import { ChangeRfidReaderTypeCommand, RfidReaderListItem, UpdateRfidReaderCommand } from '../../rfid-reader.model';
import { RfidReadersStore } from '../../rfid-readers.store';
import { RfidReaderDetailComponent } from './rfid-reader-detail.component';
import { RfidReaderDetailStore } from './rfid-reader-detail.store';

describe('RfidReaderDetailComponent', () => {
  const rfidReader: RfidReaderListItem = {
    id: 'reader-1',
    macAddress: 'AA:BB',
    type: RfidReaderType.SwitchBox,
    name: 'Reader 1',
    socketName: null,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    assignedTool: null,
  };

  let fixture: ComponentFixture<RfidReaderDetailComponent>;
  let storeMock: {
    rfidReader: WritableSignal<RfidReaderListItem | null>;
    isLoading: WritableSignal<boolean>;
    hasLoadError: WritableSignal<boolean>;
    setRfidReaderId: Mock;
    reloadRfidReader: Mock;
    updateRfidReader: Mock;
    changeRfidReaderType: Mock;
    deleteRfidReader: Mock;
  };
  let rfidReadersStoreMock: {
    rfidReaders: WritableSignal<RfidReaderListItem[]>;
    reloadRfidReaders: Mock;
  };
  let openDialog: Mock;
  let openDeleteRfidReader: Mock;

  beforeEach(async () => {
    storeMock = {
      rfidReader: signal(rfidReader),
      isLoading: signal(false),
      hasLoadError: signal(false),
      setRfidReaderId: vi.fn(),
      reloadRfidReader: vi.fn(),
      updateRfidReader: vi.fn(),
      changeRfidReaderType: vi.fn(),
      deleteRfidReader: vi.fn(),
    };
    rfidReadersStoreMock = {
      rfidReaders: signal([rfidReader, { ...rfidReader, id: 'reader-2', name: 'Theke' }]),
      reloadRfidReaders: vi.fn(),
    };
    openDialog = vi.fn();
    openDeleteRfidReader = vi.fn();

    await TestBed.configureTestingModule({
      imports: [RfidReaderDetailComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService(),
        { provide: MatDialog, useValue: { open: openDialog } },
        { provide: DeleteRfidReaderDialogService, useValue: { open: openDeleteRfidReader } },
        { provide: RfidReadersStore, useValue: rfidReadersStoreMock },
      ],
    })
      .overrideComponent(RfidReaderDetailComponent, {
        set: { providers: [{ provide: RfidReaderDetailStore, useValue: storeMock }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(RfidReaderDetailComponent);
    fixture.componentRef.setInput('id', 'reader-1');
    await fixture.whenStable();
  });

  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector);
  }

  function child<T>(component: new (...args: never[]) => T): T {
    return fixture.debugElement.query(By.directive(component)).componentInstance;
  }

  it('should load the reader of the route and all readers for the name check', () => {
    expect(storeMock.setRfidReaderId).toHaveBeenCalledOnce();
    expect(rfidReadersStoreMock.reloadRfidReaders).toHaveBeenCalledOnce();
  });

  it('should reload the reader and the list', () => {
    query('schbar-page-header button[matIconButton]')?.click();

    expect(storeMock.reloadRfidReader).toHaveBeenCalledOnce();
    expect(rfidReadersStoreMock.reloadRfidReaders).toHaveBeenCalledTimes(2);
  });

  it('should show the name as title with type and MAC address and link back to the list', () => {
    expect(query('h1')?.textContent?.trim()).toBe('Reader 1');
    expect(query('schbar-status-badge .label')?.textContent?.trim()).toBe('rfidReaders.types.switch_box');
    expect(query('schbar-status-badge mat-icon')).toBeNull();
    expect(query('.icon-tile mat-icon')?.textContent).toBe('electrical_services');
    expect(query('.mac-address')?.textContent?.trim()).toBe('AA:BB');
    expect(query('.breadcrumbs a')?.getAttribute('href')).toBe('/rfid-readers');
  });

  it('should show the MAC address as title and a warning badge for a new reader', async () => {
    storeMock.rfidReader.set({ ...rfidReader, name: null, type: null });
    await fixture.whenStable();

    expect(query('h1')?.textContent?.trim()).toBe('AA:BB');
    expect(query('schbar-status-badge.tone-danger .label')?.textContent?.trim()).toBe('rfidReaders.types.none');
  });

  it('should pass the reader to its cards', () => {
    expect(child(RfidReaderDetailInfoComponent).rfidReaderDetailInfo()).toBe(rfidReader);
    expect(child(RfidReaderDetailTypeComponent).rfidReaderDetailType()).toEqual({
      id: 'reader-1',
      type: RfidReaderType.SwitchBox,
      lockingTool: null,
    });
  });

  describe('edit', () => {
    const command: UpdateRfidReaderCommand = { rfidReaderId: 'reader-1', name: 'Neu', socketName: 'neu' };

    it('should open the form from the info card with all readers and update the reader', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(command) });

      child(RfidReaderDetailInfoComponent).editRequested.emit();

      expect(openDialog).toHaveBeenCalledExactlyOnceWith(
        UpdateRfidReaderFormComponent,
        expect.objectContaining({
          ...FORM_DIALOG_CONFIG,
          data: { rfidReader, existingRfidReaders: rfidReadersStoreMock.rfidReaders },
        }),
      );
      expect(storeMock.updateRfidReader).toHaveBeenCalledExactlyOnceWith(command);
    });

    it('should open the form from the header', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(command) });

      query('schbar-page-header .actions button[matButton]')?.click();

      expect(storeMock.updateRfidReader).toHaveBeenCalledExactlyOnceWith(command);
    });

    it('should not update the reader when the form is cancelled', () => {
      openDialog.mockReturnValue({ afterClosed: () => of(undefined) });

      child(RfidReaderDetailInfoComponent).editRequested.emit();

      expect(storeMock.updateRfidReader).not.toHaveBeenCalled();
    });
  });

  it('should change the type', () => {
    const command: ChangeRfidReaderTypeCommand = { rfidReaderId: 'reader-1', type: RfidReaderType.GateKeeperIn };

    child(RfidReaderDetailTypeComponent).typeChangeRequested.emit(command);

    expect(storeMock.changeRfidReaderType).toHaveBeenCalledExactlyOnceWith(command);
  });

  describe('delete', () => {
    it('should delete the reader from the danger zone after confirmation', () => {
      openDeleteRfidReader.mockReturnValue(of(true));

      query('schbar-danger-zone button')?.click();

      expect(openDeleteRfidReader).toHaveBeenCalledExactlyOnceWith({
        name: 'Reader 1',
        type: RfidReaderType.SwitchBox,
        macAddress: 'AA:BB',
        assignedToolName: null,
      });
      expect(storeMock.deleteRfidReader).toHaveBeenCalledExactlyOnceWith({ rfidReaderId: 'reader-1' });
    });

    it('should delete the reader from the ⋯ menu after confirmation', async () => {
      openDeleteRfidReader.mockReturnValue(of(true));

      query('schbar-row-menu button')?.click();
      await fixture.whenStable();
      document.querySelector<HTMLElement>('.danger-menu-item')?.click();

      expect(storeMock.deleteRfidReader).toHaveBeenCalledExactlyOnceWith({ rfidReaderId: 'reader-1' });
    });

    it('should not delete the reader when the dialog is cancelled', () => {
      openDeleteRfidReader.mockReturnValue(of(false));

      query('schbar-danger-zone button')?.click();

      expect(storeMock.deleteRfidReader).not.toHaveBeenCalled();
    });

    describe('switch box with a tool', () => {
      beforeEach(async () => {
        storeMock.rfidReader.set({ ...rfidReader, assignedTool: { id: 'tool-1', name: 'Bandsäge' } });
        await fixture.whenStable();
      });

      it('should explain why it cannot be deleted and link to the tool', () => {
        expect(query('schbar-danger-zone p')?.textContent?.trim()).toBe(
          'rfidReaders.pages.rfidReaderDetails.hints.dangerZoneAssignedTool',
        );
        expect(query('schbar-danger-zone a')?.getAttribute('href')).toBe('/tools/tool-1?tab=hardware');
        expect(query('schbar-danger-zone button')).toBeNull();
      });

      it('should lock the type with the tool', () => {
        expect(child(RfidReaderDetailTypeComponent).rfidReaderDetailType().lockingTool).toEqual({
          id: 'tool-1',
          name: 'Bandsäge',
        });
      });

      it('should not offer to delete it in the ⋯ menu', async () => {
        query('schbar-row-menu button')?.click();
        await fixture.whenStable();

        expect(document.querySelector('.danger-menu-item')).toBeNull();
      });

      // not reachable from the page – should the state change while the menu is open
      it('should explain the assigned tool and lead to it', () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        openDeleteRfidReader.mockReturnValue(of(true));

        fixture.componentInstance['deleteRfidReader']();

        expect(openDeleteRfidReader).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ assignedToolName: 'Bandsäge' }),
        );
        expect(navigate).toHaveBeenCalledExactlyOnceWith(['tools', 'tool-1'], { queryParams: { tab: 'hardware' } });
        expect(storeMock.deleteRfidReader).not.toHaveBeenCalled();
      });
    });
  });
});
