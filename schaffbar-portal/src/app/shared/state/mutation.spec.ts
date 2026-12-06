import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MatSnackBar } from '@angular/material/snack-bar';

import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { config, exhaustMap, Observable, pipe, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { SUCCESS_SNACKBAR_DURATION_MS } from '../snack-bar/snack-bar-constants';
import { Mutation, mutation } from './mutation';

describe('mutation', () => {
  // every call of the request returns a new Subject, so the test decides when it succeeds or fails
  let responses: Subject<void>[];
  let request: Mock<(command: string) => Observable<void>>;
  let onSuccess: Mock<() => void>;
  let createItem: Mutation<string>;
  let openSnackBar: Mock;

  beforeEach(() => {
    openSnackBar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: MatSnackBar, useValue: { open: openSnackBar } },
      ],
    });
    responses = [];
    request = vi.fn(() => {
      const response = new Subject<void>();
      responses.push(response);
      return response;
    });
    onSuccess = vi.fn();
    createItem = TestBed.runInInjectionContext(() => mutation<string>({ request, onSuccess }));
  });

  function succeed(index: number): void {
    responses[index].next();
    responses[index].complete();
  }

  it('should be pending while the request is running and call onSuccess afterwards', () => {
    expect(createItem.isPending()).toBe(false);

    createItem('A');
    expect(request).toHaveBeenCalledExactlyOnceWith('A');
    expect(createItem.isPending()).toBe(true);

    succeed(0);
    expect(createItem.isPending()).toBe(false);
    expect(onSuccess).toHaveBeenCalledOnce();
  });

  it('should ignore further calls while a request is running (double click)', () => {
    createItem('A');
    createItem('A');

    expect(request).toHaveBeenCalledOnce();
  });

  it('should keep working after a failed request', () => {
    createItem('A');
    responses[0].error(new Error('500'));

    expect(createItem.isPending()).toBe(false);
    expect(onSuccess).not.toHaveBeenCalled();

    createItem('B');
    expect(request).toHaveBeenLastCalledWith('B');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('should call onError with the error of a failed request', () => {
    const onError = vi.fn();
    const withOnError = TestBed.runInInjectionContext(() => mutation<string>({ request, onSuccess, onError }));
    const error = new Error('500');

    withOnError('A');
    responses[0].error(error);

    expect(onError).toHaveBeenCalledExactlyOnceWith(error);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(withOnError.isPending()).toBe(false);

    withOnError('B');
    expect(request).toHaveBeenCalledTimes(2);
  });

  describe('success message', () => {
    let itemName: string;
    let withMessage: Mutation<string>;

    beforeEach(() => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('de', { items: { created: '{{name}} angelegt' } });
      translate.use('de');
      itemName = 'Bandsäge';
      // the name comes from outside the command, like a store reads it from its loaded data
      withMessage = TestBed.runInInjectionContext(() =>
        mutation<string>({
          request,
          onSuccess,
          successMessage: () => ({ key: 'items.created', params: { name: itemName } }),
        }),
      );
    });

    it('should show the translated message after onSuccess, for 4 seconds and without a button', () => {
      withMessage('A');
      expect(openSnackBar).not.toHaveBeenCalled();
      succeed(0);

      expect(openSnackBar).toHaveBeenCalledExactlyOnceWith('Bandsäge angelegt', undefined, {
        duration: SUCCESS_SNACKBAR_DURATION_MS,
      });
      expect(onSuccess.mock.invocationCallOrder[0]).toBeLessThan(openSnackBar.mock.invocationCallOrder[0]);
    });

    it('should take the parameters when the command arrives, not when it has succeeded', () => {
      withMessage('A');
      itemName = 'Kreissäge';
      succeed(0);

      expect(openSnackBar).toHaveBeenCalledExactlyOnceWith('Bandsäge angelegt', undefined, {
        duration: SUCCESS_SNACKBAR_DURATION_MS,
      });
    });

    it('should show no message when the request fails', () => {
      withMessage('A');
      responses[0].error(new Error('500'));

      expect(openSnackBar).not.toHaveBeenCalled();
    });

    it('should show one message for a call ignored while the request runs (double click)', () => {
      withMessage('A');
      withMessage('A');
      succeed(0);

      expect(openSnackBar).toHaveBeenCalledOnce();
    });

    it('should show no message for a mutation without one', () => {
      createItem('A');
      succeed(0);

      expect(onSuccess).toHaveBeenCalledOnce();
      expect(openSnackBar).not.toHaveBeenCalled();
    });
  });

  it('illustrates why the error has to be handled: without it the rxMethod stops after the first error', async () => {
    const withoutErrorHandling = TestBed.runInInjectionContext(() =>
      rxMethod<string>(pipe(exhaustMap((command) => request(command)))),
    );

    withoutErrorHandling('A');
    // the error reaches the outer stream of the rxMethod and ends it – RxJS reports it (asynchronously) as unhandled
    const unhandledErrors: unknown[] = [];
    config.onUnhandledError = (error) => unhandledErrors.push(error);
    responses[0].error(new Error('500'));
    await new Promise((resolve) => setTimeout(resolve));
    config.onUnhandledError = null;
    expect(unhandledErrors).toHaveLength(1);

    withoutErrorHandling('B');
    expect(request).toHaveBeenCalledOnce(); // 'B' never reaches the backend
  });
});
