import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AppState } from 'react-native';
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
  readonly levelId: string;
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
  readonly sessionRef: RefObject<GameSession | null>;
  /** True while New level holds the current session's busy guard. */
  readonly isBusy: () => boolean;
  /** Changes with every new session; state tied to one session resets when it changes. */
  readonly sessionKey: string;
  readonly loaded: LoadedGame | null;
  readonly isCurrentLevel: boolean;
  readonly error: Error | null;
  readonly busy: boolean;
  readonly canUndo: boolean;
  readonly reload: () => void;
  /** Sets or releases the busy guard outside `runOperation` (New level holds it). */
  readonly setBusy: (next: boolean) => void;
  readonly runOperation: (
    operation: (session: GameSession) => GameSessionActionResult,
    intent?: OperationIntent,
  ) => GameSessionActionResult | null;
  readonly runAction: (action: GameAction) => GameSessionActionResult | null;
};

/** The preset a generated game was made at. A Custom game has none, so it offers no New level. */
function presetOf(generation: GenerationMetadata): Difficulty | null {
  return generation.difficulty === 'custom' ? null : generation.difficulty;
}

export function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

/**
 * Owns the `GameSession` of one level: loading, the busy guard, undo availability, the
 * autosave flush when the app leaves the foreground, and `runOperation`, the
 * single path for every session call.
 */
export function useGameSession(levelId: string, callbacks: SessionCallbacks): GameSessionHandle {
  const services = useServices();
  const { onBegin, onResult, onSettled } = callbacks;
  const sessionRef = useRef<GameSession | null>(null);
  const busySessionRef = useRef<GameSession | null>(null);
  const [loaded, setLoaded] = useState<LoadedGame | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [busy, setBusy] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const { undoMode } = useAppOptions();
  const loadedLevel = loaded?.level ?? null;

  const isBusy = useCallback(
    () => busySessionRef.current !== null && busySessionRef.current === sessionRef.current,
    [],
  );

  const setBusyBoth = useCallback((next: boolean) => {
    // With no session there is nothing to guard; `busy` and `isBusy()` must keep agreeing.
    if (next && sessionRef.current === null) {
      return;
    }
    busySessionRef.current = next ? sessionRef.current : null;
    setBusy(next);
  }, []);

  // The Undo option is read at each undo, so a change can make undo (un)available mid-game.
  useEffect(() => {
    const session = sessionRef.current;
    if (session !== null && loadedLevel !== null) {
      setCanUndo(session.canUndo());
    }
  }, [undoMode, loadedLevel]);

  // Rebuilt services create a new session too, so they count as a new key.
  const [seenServices, setSeenServices] = useState(services);
  const [servicesEpoch, setServicesEpoch] = useState(0);
  if (seenServices !== services) {
    setSeenServices(services);
    setServicesEpoch((epoch) => epoch + 1);
  }

  // Each level load, reload or services rebuild creates a new session with nothing in flight.
  const sessionKey = `${levelId}:${reloadToken}:${servicesEpoch}`;
  useResetOnChange(sessionKey, () => {
    setBusy(false);
    setCanUndo(false);
    setError(null);
  });

  useEffect(() => {
    let cancelled = false;
    const session = services.createSession();
    sessionRef.current = session;
    // Release any reference to a previous busy session; `isBusy()` already treats a new
    // session as idle because `busySessionRef` tracks the session that claimed it.
    busySessionRef.current = null;

    session
      .load(levelId)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setLoaded({
          levelId,
          level: result.level,
          state: result.state,
          difficulty: presetOf(result.generation),
        });
        setCanUndo(session.canUndo());
        setError(null);
      })
      .catch((cause: unknown) => {
        if (cancelled) {
          return;
        }
        setError(toError(cause));
      });

    return () => {
      cancelled = true;
      // Also after unmount, so a late result is dropped.
      if (sessionRef.current === session) {
        sessionRef.current = null;
      }
      if (busySessionRef.current === session) {
        busySessionRef.current = null;
      }
    };
  }, [services, levelId, reloadToken]);

  // Autosave already starts with every applied action; this flush saves the current state once
  // more, which retries a failed write. It does not set the busy guard, so a slow write never
  // blocks the board. While New level holds the guard, the old game must not save over the new one.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        return;
      }

      const session = sessionRef.current;
      if (!session || isBusy()) {
        return;
      }

      session.flush().catch(() => undefined);
    });

    return () => subscription.remove();
  }, [isBusy]);

  const reload = useCallback(() => {
    setLoaded(null);
    setError(null);
    setReloadToken((token) => token + 1);
  }, []);

  /**
   * The single path for every session call. It runs to the end at once, and ignores calls while
   * New level holds the busy guard.
   */
  const runOperation = useCallback(
    (
      operation: (session: GameSession) => GameSessionActionResult,
      intent: OperationIntent = silentIntent(null),
    ): GameSessionActionResult | null => {
      const session = sessionRef.current;
      if (!session || isBusy()) {
        return null;
      }

      onBegin();
      try {
        const before = session.getState();
        const result = operation(session);
        setLoaded((current) => (current === null ? null : { ...current, state: result.state }));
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
    [isBusy, onBegin, onResult, onSettled],
  );

  const runAction = useCallback(
    (action: GameAction) => runOperation((session) => session.dispatch(action), intentOf(action)),
    [runOperation],
  );

  return {
    sessionRef,
    isBusy,
    sessionKey,
    loaded,
    isCurrentLevel: loaded !== null && loaded.levelId === levelId,
    error,
    busy,
    canUndo,
    reload,
    setBusy: setBusyBoth,
    runOperation,
    runAction,
  };
}
