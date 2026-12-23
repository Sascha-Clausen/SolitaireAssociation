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
  /** Stops the search. False only when the level is already being saved. */
  readonly cancel: () => boolean;
};

type Run = {
  cancelled: boolean;
  saving: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
};

/** Searches for a new game in a way that can be cancelled. Unmounting cancels. */
export function useNewGameSearch(): NewGameSearch {
  const services = useServices();
  const runRef = useRef<Run | null>(null);

  const stop = useCallback((run: Run) => {
    run.cancelled = true;
    clearTimeout(run.timer);
  }, []);

  const start = useCallback(
    (request: NewGameRequest, handlers: NewGameSearchHandlers) => {
      if (runRef.current !== null) {
        stop(runRef.current);
      }
      const run: Run = { cancelled: false, saving: false, timer: undefined };
      runRef.current = run;
      const control = {
        isCancelled: () => run.cancelled,
        onSaving: () => {
          run.saving = true;
        },
      };
      // A run that has answered can no longer be cancelled.
      const done = () => {
        if (runRef.current === run) {
          runRef.current = null;
        }
      };
      run.timer = setTimeout(() => {
        const search =
          request.mode === 'custom'
            ? services.createCustomGame(request.settings, control)
            : services.createGeneratedGame(request.mode, control);
        search.then(
          ({ levelId }) => {
            done();
            if (!run.cancelled) {
              handlers.onFound(levelId);
            }
          },
          (cause: unknown) => {
            done();
            if (!run.cancelled) {
              handlers.onFailed(cause);
            }
          },
        );
      }, SEARCH_DELAY_MS);
    },
    [services, stop],
  );

  const cancel = useCallback(() => {
    const run = runRef.current;
    if (run === null) {
      return true;
    }
    if (run.saving) {
      return false;
    }
    stop(run);
    runRef.current = null;
    return true;
  }, [stop]);

  useEffect(
    () => () => {
      if (runRef.current !== null) {
        stop(runRef.current);
      }
    },
    [stop],
  );

  return useMemo(() => ({ start, cancel }), [start, cancel]);
}
