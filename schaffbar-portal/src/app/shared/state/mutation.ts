import { inject, Signal, signal } from '@angular/core';

import { MatSnackBar } from '@angular/material/snack-bar';

import { tapResponse } from '@ngrx/operators';
import { RxMethod, rxMethod } from '@ngrx/signals/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { exhaustMap, finalize, Observable, pipe } from 'rxjs';

import { SUCCESS_SNACKBAR_DURATION_MS } from '../snack-bar/snack-bar-constants';

// the callbacks must not throw – an error thrown inside `onSuccess` or `onError` is not caught and ends the rxMethod
interface MutationConfig<TCommand> {
  request: (command: TCommand) => Observable<unknown>;
  onSuccess: () => void;
  // the snackbar is shown by the error interceptor – unless the request turns it off (`withoutErrorSnackbar()`)
  onError?: (error: unknown) => void;
  // read when the command arrives – after a rename or a delete the store no longer holds the old name
  successMessage?: (command: TCommand) => SuccessMessage;
}

export interface SuccessMessage {
  key: string;
  params?: Record<string, unknown>;
}

export type Mutation<TCommand> = RxMethod<TCommand> & {
  isPending: Signal<boolean>;
};

export function mutation<TCommand>(config: MutationConfig<TCommand>): Mutation<TCommand> {
  const snackBar = inject(MatSnackBar);
  const translate = inject(TranslateService);
  const isPending = signal(false);

  const method = rxMethod<TCommand>(
    pipe(
      // ignores further calls while a request runs – against double clicks
      exhaustMap((command) => {
        isPending.set(true);
        const successMessage = config.successMessage?.(command);
        return config.request(command).pipe(
          tapResponse({
            next: () => {
              config.onSuccess();
              if (successMessage) {
                // a missing translation returns the key – nothing here throws
                snackBar.open(translate.instant(successMessage.key, successMessage.params), undefined, {
                  duration: SUCCESS_SNACKBAR_DURATION_MS,
                });
              }
            },
            // handled inside the request stream, so only this request ends: an error that reaches the rxMethod
            // ends it for good, and every later call would silently do nothing
            error: (error) => config.onError?.(error),
          }),
          finalize(() => isPending.set(false)),
        );
      }),
    ),
  );

  return Object.assign(method, { isPending: isPending.asReadonly() });
}
