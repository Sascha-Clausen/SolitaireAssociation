import { useCallback, useMemo, useState } from 'react';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { errorText } from '../i18n/error-text';
import { useStrings } from '../i18n/strings-context';
import type { GameSessionHandle } from './use-game-session';
import { useResetOnChange } from './use-reset-on-change';

export type NewLevel = {
  /** True for a generated game, which can be followed by a new level at its difficulty. */
  readonly available: boolean;
  readonly error: string | null;
  /**
   * Holds the session for a New level and returns its difficulty, or `null` when there is none to
   * make. While it is held the old game accepts no action and saves nothing.
   */
  readonly begin: () => Difficulty | null;
  /** Releases the session after a New level that was cancelled or failed, keeping the failure. */
  readonly end: (cause?: unknown) => void;
  readonly clearError: () => void;
};

/** The New level of a game: what the old game does while the screen searches for the next one. */
export function useNewLevel(
  sessionKey: string,
  { getSession, loaded, hold, release }: GameSessionHandle,
  onStart: () => void,
): NewLevel {
  const strings = useStrings();
  // The failure itself is kept, so its text follows the player's language (`errorText`).
  const [failure, setFailure] = useState<{ readonly cause: unknown } | null>(null);
  const difficulty = loaded?.difficulty ?? null;

  useResetOnChange(sessionKey, () => setFailure(null));

  // After a success the session stays held: the new level's save has been started, and the old
  // game must never overwrite it.
  const begin = useCallback((): Difficulty | null => {
    if (difficulty === null || getSession() === null) {
      return null;
    }
    onStart();
    hold();
    setFailure(null);
    return difficulty;
  }, [difficulty, getSession, hold, onStart]);

  const end = useCallback(
    (cause?: unknown) => {
      release();
      if (cause !== undefined) {
        setFailure({ cause });
      }
    },
    [release],
  );

  const clearError = useCallback(() => setFailure(null), []);
  const error = useMemo(
    () => (failure === null ? null : errorText(failure.cause, strings)),
    [failure, strings],
  );

  return { available: difficulty !== null, error, begin, end, clearError };
}
