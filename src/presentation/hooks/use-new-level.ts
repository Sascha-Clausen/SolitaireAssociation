import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { errorText } from '../i18n/error-text';
import { useStrings } from '../i18n/strings-context';
import { useServices } from '../services-context';
import type { GameSessionHandle } from './use-game-session';
import { useResetOnChange } from './use-reset-on-change';
import { useSound } from './use-sound';

export type NewLevel = {
  /** True for a generated game, which can be followed by a new level at its difficulty. */
  readonly available: boolean;
  /** Stays true after success: this screen is waiting to be replaced. */
  readonly pending: boolean;
  readonly error: string | null;
  /** Generates a new level and starts its save. Resolves with its ID, or `null` when there is none to open. */
  readonly create: () => Promise<string | null>;
  readonly clearError: () => void;
};

/** The New level search of a game. It never outlives the screen or the session that asked for it. */
export function useNewLevel(
  sessionKey: string,
  { getSession, loaded, hold, release }: GameSessionHandle,
  onStart: () => void,
): NewLevel {
  const services = useServices();
  const strings = useStrings();
  const playSound = useSound();
  const [pending, setPending] = useState(false);
  // The failure itself is kept, so its text follows the player's language (`errorText`).
  const [failure, setFailure] = useState<{ readonly cause: unknown } | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const difficulty = loaded?.difficulty ?? null;

  useResetOnChange(sessionKey, () => {
    setPending(false);
    setFailure(null);
  });

  useEffect(
    () => () => {
      requestRef.current?.abort();
      requestRef.current = null;
    },
    [sessionKey],
  );

  const create = useCallback(async (): Promise<string | null> => {
    if (difficulty === null || getSession() === null) {
      return null;
    }

    onStart();
    hold();
    setPending(true);
    setFailure(null);
    const request = new AbortController();
    requestRef.current = request;

    try {
      const created = await services.createGeneratedGame(difficulty, request.signal);
      if (request.signal.aborted) {
        return null;
      }
      // The session stays held: the new level's save has been started, and the old game must
      // never overwrite it.
      playSound('deal');
      return created.levelId;
    } catch (cause: unknown) {
      if (!request.signal.aborted) {
        setFailure({ cause });
        setPending(false);
        release();
      }
      return null;
    }
  }, [services, difficulty, getSession, hold, release, onStart, playSound]);

  const clearError = useCallback(() => setFailure(null), []);
  const error = useMemo(
    () => (failure === null ? null : errorText(failure.cause, strings)),
    [failure, strings],
  );

  return { available: difficulty !== null, pending, error, create, clearError };
}
