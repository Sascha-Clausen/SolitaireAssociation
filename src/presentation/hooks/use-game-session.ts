import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { toError } from '@/application/errors';
import type { GameSession } from '@/application/game-session';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GenerationMetadata } from '@/application/ports/game-repository';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { intentOf, silentIntent, type OperationIntent } from '../game-feedback';
import { useServices } from '../services-context';
import { useAppOptions } from './use-app-options';
import { useResetOnChange } from './use-reset-on-change';

type LoadedGame = {
  /** The session that loaded it; see `useSessionKey`. */
  readonly sessionKey: string;
  readonly level: LevelDefinition;
  readonly state: GameState;
  /** `null` for a Custom level. */
  readonly difficulty: Difficulty | null;
};

/**
 * What the owner of the transient state (selection, hints, sounds) hears from the session. Every
 * callback must be stable, because the session hook lists them as dependencies.
 */
export type SessionCallbacks = {
  /** An operation began. */
  readonly onBegin: () => void;
  /** A current operation returned `result`; `before` is the state it started from. */
  readonly onResult: (
    result: GameSessionActionResult,
    before: GameState,
    intent: OperationIntent,
  ) => void;
  /** A current operation ended, whether it returned, threw, or was ignored by the engine. */
  readonly onSettled: () => void;
};

export type GameSessionHandle = {
  /** The session, or `null` while it takes no action: before the level has loaded, or while held. */
  readonly getSession: () => GameSession | null;
  /** The game of the current session key, or `null` while it loads. */
  readonly loaded: LoadedGame | null;
  readonly error: Error | null;
  readonly canUndo: boolean;
  /** Stops every action and save of the current session (New level). */
  readonly hold: () => void;
  readonly release: () => void;
  readonly runOperation: (
    operation: (session: GameSession) => GameSessionActionResult,
    intent?: OperationIntent,
  ) => GameSessionActionResult | null;
  readonly runAction: (
    action: GameAction,
    origin?: OperationIntent['origin'],
  ) => GameSessionActionResult | null;
};

/** The preset a generated game was made at. A Custom game has none, so it offers no New level. */
function presetOf(generation: GenerationMetadata): Difficulty | null {
  return generation.difficulty === 'custom' ? null : generation.difficulty;
}

/**
 * Names the current session. It changes with another level, a reload and rebuilt services, and
 * state tied to one session resets when it changes.
 */
export function useSessionKey(levelId: string | null): {
  readonly sessionKey: string;
  readonly reload: () => void;
} {
  const services = useServices();
  const [reloadToken, setReloadToken] = useState(0);
  // Rebuilt services create a new session too, so they count as a new key.
  const [seenServices, setSeenServices] = useState(services);
  const [servicesEpoch, setServicesEpoch] = useState(0);
  if (seenServices !== services) {
    setSeenServices(services);
    setServicesEpoch((epoch) => epoch + 1);
  }
  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  return { sessionKey: `${levelId}:${reloadToken}:${servicesEpoch}`, reload };
}

/**
 * Owns the `GameSession` of one level (none for `null`): loading, the hold of New level, undo
 * availability, the autosave flush when the app leaves the foreground, and `runOperation`, the
 * single path for every session call.
 */
export function useGameSession(
  levelId: string | null,
  sessionKey: string,
  { onBegin, onResult, onSettled }: SessionCallbacks,
): GameSessionHandle {
  const services = useServices();
  const { undoMode } = useAppOptions();
  const sessionRef = useRef<GameSession | null>(null);
  const heldRef = useRef(false);
  const [loadedGame, setLoadedGame] = useState<LoadedGame | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const loaded = loadedGame?.sessionKey === sessionKey ? loadedGame : null;

  useResetOnChange(sessionKey, () => {
    setCanUndo(false);
    setError(null);
  });

  const getSession = useCallback(() => (heldRef.current ? null : sessionRef.current), []);
  const hold = useCallback(() => {
    heldRef.current = true;
  }, []);
  const release = useCallback(() => {
    heldRef.current = false;
  }, []);

  useEffect(() => {
    if (levelId === null) {
      return undefined;
    }
    let cancelled = false;
    const session = services.createSession();
    heldRef.current = false;

    session
      .load(levelId)
      .then((result) => {
        if (cancelled) {
          return;
        }
        // Only now: before this, no action can reach the session.
        sessionRef.current = session;
        setLoadedGame({
          sessionKey,
          level: result.level,
          state: result.state,
          difficulty: presetOf(result.generation),
        });
        setCanUndo(session.canUndo());
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(toError(cause));
        }
      });

    return () => {
      cancelled = true;
      // Also after unmount, so a late event finds no session.
      sessionRef.current = null;
    };
  }, [services, levelId, sessionKey]);

  // The Undo option is read at each undo, so a change can make undo (un)available mid-game.
  useEffect(() => {
    if (sessionRef.current !== null) {
      setCanUndo(sessionRef.current.canUndo());
    }
  }, [undoMode]);

  // Autosave already starts with every applied action; this flush saves the current state once
  // more, which retries a failed write. It does not hold the session, so a slow write never
  // blocks the board. While New level holds it, the old game must not save over the new one.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        return;
      }

      getSession()
        ?.flush()
        .catch(() => undefined);
    });

    return () => subscription.remove();
  }, [getSession]);

  /**
   * The single path for every session call. It runs to the end at once, and ignores calls while
   * there is no session to take them.
   */
  const runOperation = useCallback(
    (
      operation: (session: GameSession) => GameSessionActionResult,
      intent: OperationIntent = silentIntent(null),
    ): GameSessionActionResult | null => {
      const session = getSession();
      if (session === null) {
        return null;
      }

      onBegin();
      try {
        const before = session.getState();
        const result = operation(session);
        setLoadedGame((current) => (current === null ? null : { ...current, state: result.state }));
        setCanUndo(session.canUndo());
        setError(null);
        onResult(result, before, intent);
        return result;
      } catch (cause: unknown) {
        setError(toError(cause));
        return null;
      } finally {
        onSettled();
      }
    },
    [getSession, onBegin, onResult, onSettled],
  );

  const runAction = useCallback(
    (action: GameAction, origin?: OperationIntent['origin']) =>
      runOperation((session) => session.dispatch(action), intentOf(action, origin)),
    [runOperation],
  );

  return { getSession, loaded, error, canUndo, hold, release, runOperation, runAction };
}
