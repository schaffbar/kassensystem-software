import { Signal, signal } from '@angular/core';

import { tapResponse } from '@ngrx/operators';
import { RxMethod, rxMethod } from '@ngrx/signals/rxjs-interop';
import { exhaustMap, finalize, Observable, pipe } from 'rxjs';

// the callbacks must not throw – an error thrown inside `onSuccess` or `onError` is not caught and ends the rxMethod
interface MutationConfig<TCommand> {
  request: (command: TCommand) => Observable<unknown>;
  onSuccess: () => void;
  // the snackbar is shown by the error interceptor anyway
  onError?: (error: unknown) => void;
}

export type Mutation<TCommand> = RxMethod<TCommand> & {
  isPending: Signal<boolean>;
};

export function mutation<TCommand>(config: MutationConfig<TCommand>): Mutation<TCommand> {
  const isPending = signal(false);

  const method = rxMethod<TCommand>(
    pipe(
      // ignores further calls while a request runs – against double clicks
      exhaustMap((command) => {
        isPending.set(true);
        return config.request(command).pipe(
          tapResponse({
            next: () => config.onSuccess(),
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
