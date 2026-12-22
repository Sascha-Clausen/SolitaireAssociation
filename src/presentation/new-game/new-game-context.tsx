import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { CustomSettings } from '@/domain/generation/custom-settings';
import type { Difficulty } from '@/domain/generation/difficulty-config';

/** The level a player asked for, which the game screen searches for (ADR-0042). */
export type NewGameRequest =
  { readonly mode: Difficulty } | { readonly mode: 'custom'; readonly settings: CustomSettings };

export type NewGameFailure = {
  readonly request: NewGameRequest;
  readonly cause: unknown;
};

export type NewGameHandoff = {
  readonly request: NewGameRequest | null;
  readonly failure: NewGameFailure | null;
  /** Stores the request for the game screen and clears the failure. */
  readonly open: (request: NewGameRequest) => void;
  /** Records why the current request made no level. */
  readonly fail: (cause: unknown) => void;
  readonly clearFailure: () => void;
};

const NewGameContext = createContext<NewGameHandoff | null>(null);

/** Carries a new game request and its error between screens, in memory only. */
export function NewGameProvider({ children }: { readonly children: ReactNode }) {
  const [request, setRequest] = useState<NewGameRequest | null>(null);
  const [failure, setFailure] = useState<NewGameFailure | null>(null);
  // `fail` runs long after `open`, from a search that kept an older render's callbacks.
  const requestRef = useRef<NewGameRequest | null>(null);

  const open = useCallback((next: NewGameRequest) => {
    requestRef.current = next;
    setRequest(next);
    setFailure(null);
  }, []);
  const fail = useCallback((cause: unknown) => {
    if (requestRef.current !== null) {
      setFailure({ request: requestRef.current, cause });
    }
  }, []);
  const clearFailure = useCallback(() => setFailure(null), []);

  const value = useMemo(
    () => ({ request, failure, open, fail, clearFailure }),
    [request, failure, open, fail, clearFailure],
  );
  return <NewGameContext.Provider value={value}>{children}</NewGameContext.Provider>;
}

export function useNewGame(): NewGameHandoff {
  const handoff = useContext(NewGameContext);
  if (handoff === null) {
    throw new Error('useNewGame needs a NewGameProvider.');
  }
  return handoff;
}
