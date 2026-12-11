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
  /** `null` for a shipped or Custom level. */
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
  /** True while an operation or New level holds the current session's busy guard. */
  readonly isBusy: () => boolean;
  /** Changes with every new session; state tied to one session resets when it changes. */
  readonly sessionKey: string;
  readonly loaded: LoadedGame | null;
  readonly isCurrentLevel: boolean;
  readonly error: Error | null;
  readonly busy: boolean;
  readonly canUndo: boolean;
  readonly nextLevelId: string | null;
  readonly reload: () => void;
  /** Sets or releases the busy guard outside `runOperation` (New level holds it). */
  readonly setBusy: (next: boolean) => void;
  readonly runOperation: (
    operation: (session: GameSession) => Promise<GameSessionActionResult>,
    intent?: OperationIntent,
  ) => Promise<GameSessionActionResult | null>;
  readonly runAction: (action: GameAction) => Promise<GameSessionActionResult | null>;
};

/** The preset a generated game was made at. A Custom game has none, so it offers no New level. */
function presetOf(generation: GenerationMetadata | null): Difficulty | null {
  return generation === null || generation.difficulty === 'custom' ? null : generation.difficulty;
}

export function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

/**
 * Owns the `GameSession` of one level: loading, the busy guard, undo availability, the next
 * shipped level, the autosave flush when the app leaves the foreground, and `runOperation`, the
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
  const [nextLevelId, setNextLevelId] = useState<string | null>(null);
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
    setNextLevelId(null);
    setError(null);
  });

  useEffect(() => {
    let cancelled = false;
    const session = services.createSession();
    sessionRef.current = session;
    // Release any reference to a previous busy session; `isBusy()` already treats a new
    // session as idle because `busySessionRef` tracks the session that claimed it.
    busySessionRef.current = null;

    // Only a shipped level has a next one; a generated game never reads the level index. A
    // failing index only hides the next-level button; it never fails the game.
    const findNextLevelId = async () => {
      try {
        const nextId = await services.findNextShippedLevelId(levelId);
        if (!cancelled) {
          setNextLevelId(nextId);
        }
      } catch {
        if (!cancelled) {
          setNextLevelId(null);
        }
      }
    };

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
        return result.generation === null ? findNextLevelId() : undefined;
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

  // Autosave already runs after every applied action; this flush covers the app being
  // backgrounded or killed. The flush counts as a busy operation, so it never races a dispatch
  // and a dispatch never starts during it. Skipping a flush while busy loses nothing, because
  // the in-flight operation saves when it completes.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        return;
      }

      const session = sessionRef.current;
      if (!session || isBusy()) {
        return;
      }

      setBusyBoth(true);
      session
        .flush()
        .catch(() => undefined)
        .finally(() => {
          if (sessionRef.current === session) {
            setBusyBoth(false);
          }
        });
    });

    return () => subscription.remove();
  }, [isBusy, setBusyBoth]);

  const reload = useCallback(() => {
    setLoaded(null);
    setError(null);
    setNextLevelId(null);
    setReloadToken((token) => token + 1);
  }, []);

  /**
   * The single path for every session call. It ignores calls while another operation is in
   * flight, and drops a result whose session was replaced by a reload or a level change.
   */
  const runOperation = useCallback(
    async (
      operation: (session: GameSession) => Promise<GameSessionActionResult>,
      intent: OperationIntent = silentIntent(null),
    ): Promise<GameSessionActionResult | null> => {
      const session = sessionRef.current;
      if (!session || isBusy()) {
        return null;
      }

      const isCurrent = () => sessionRef.current === session;
      const before = session.getState();

      setBusyBoth(true);
      onBegin();

      try {
        const result = await operation(session);
        if (!isCurrent()) {
          return null;
        }
        setLoaded((current) => (current === null ? null : { ...current, state: result.state }));
        setCanUndo(session.canUndo());
        setError(null);
        onResult(result, before, intent);
        return result;
      } catch (cause: unknown) {
        if (isCurrent()) {
          setError(toError(cause));
        }
        return null;
      } finally {
        if (isCurrent()) {
          setBusyBoth(false);
          onSettled();
        }
      }
    },
    [isBusy, setBusyBoth, onBegin, onResult, onSettled],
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
    nextLevelId,
    reload,
    setBusy: setBusyBoth,
    runOperation,
    runAction,
  };
}
