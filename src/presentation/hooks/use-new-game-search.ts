import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { NewGameRequest } from '../new-game/new-game-context';
import { useServices } from '../services-context';

/**
 * The stack starts its slide in a zero-delay timeout after mount, and the shuffle must reach the
 * UI thread first; the first seed would block both.
 */
export const SEARCH_DELAY_MS = 100;

export type NewGameSearchHandlers = {
  readonly onFound: (levelId: string) => void;
  readonly onFailed: (cause: unknown) => void;
};

export type NewGameSearch = {
  readonly start: (request: NewGameRequest, handlers: NewGameSearchHandlers) => void;
  /** Stops the search, if one is running: no game is saved, opened or reported as failed. */
  readonly cancel: () => void;
};

type Run = {
  readonly controller: AbortController;
  timer: ReturnType<typeof setTimeout> | undefined;
};

/** Searches for a new game in a way that can be cancelled. Unmounting cancels. */
export function useNewGameSearch(): NewGameSearch {
  const services = useServices();
  const runRef = useRef<Run | null>(null);

  const cancel = useCallback(() => {
    runRef.current?.controller.abort();
    clearTimeout(runRef.current?.timer);
    runRef.current = null;
  }, []);

  const start = useCallback(
    (request: NewGameRequest, handlers: NewGameSearchHandlers) => {
      cancel();
      const run: Run = { controller: new AbortController(), timer: undefined };
      runRef.current = run;
      const { signal } = run.controller;
      // False for a cancelled run, whose answer is dropped.
      const finish = () => {
        if (runRef.current !== run) {
          return false;
        }
        runRef.current = null;
        return true;
      };
      run.timer = setTimeout(() => {
        const search =
          request.mode === 'custom'
            ? services.createCustomGame(request.settings, signal)
            : services.createGeneratedGame(request.mode, signal);
        search.then(
          ({ levelId }) => {
            if (finish()) {
              handlers.onFound(levelId);
            }
          },
          (cause: unknown) => {
            if (finish()) {
              handlers.onFailed(cause);
            }
          },
        );
      }, SEARCH_DELAY_MS);
    },
    [services, cancel],
  );

  useEffect(() => cancel, [cancel]);

  return useMemo(() => ({ start, cancel }), [start, cancel]);
}
