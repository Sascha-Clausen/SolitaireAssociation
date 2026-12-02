import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameSession } from '@/application/game-session';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { useServices } from '@/infrastructure/services/services-provider';
import { selectGameViewModel, type GameViewModel } from '../selectors/game-view-model';

export type UseGamePhase = 'loading' | 'ready' | 'error';

export type UseGameResult = {
  readonly phase: UseGamePhase;
  readonly level: LevelDefinition | null;
  readonly state: GameState | null;
  readonly viewModel: GameViewModel | null;
  readonly error: Error | null;
  readonly reload: () => void;
  readonly restart: () => Promise<void>;
};

type LoadedGame = {
  readonly levelId: string;
  readonly level: LevelDefinition;
  readonly state: GameState;
};

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

/**
 * Loads one level through `GameSession` and projects it into a view model.
 *
 * Phase 6 uses this for display only. Tap handling, dispatch, feedback, and AppState saves are
 * layered onto the same hook in Phase 7.
 */
export function useGame(levelId: string): UseGameResult {
  const services = useServices();
  const sessionRef = useRef<GameSession | null>(null);
  const [loaded, setLoaded] = useState<LoadedGame | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const session = services.createSession();
    sessionRef.current = session;

    session
      .load(levelId)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setLoaded({ levelId, level: result.level, state: result.state });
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
    };
  }, [services, levelId, reloadToken]);

  const reload = useCallback(() => {
    setLoaded(null);
    setError(null);
    setReloadToken((token) => token + 1);
  }, []);

  const restart = useCallback(async () => {
    const session = sessionRef.current;
    if (!session) {
      return;
    }

    try {
      const result = await session.restart();
      setLoaded((current) => (current === null ? null : { ...current, state: result.state }));
      setError(null);
    } catch (cause: unknown) {
      setError(toError(cause));
    }
  }, []);

  const isCurrentLevel = loaded !== null && loaded.levelId === levelId;
  const phase: UseGamePhase = error !== null ? 'error' : isCurrentLevel ? 'ready' : 'loading';
  const level = loaded !== null && loaded.levelId === levelId ? loaded.level : null;
  const state = loaded !== null && loaded.levelId === levelId ? loaded.state : null;

  const viewModel = useMemo(
    () => (level !== null && state !== null ? selectGameViewModel(state, level) : null),
    [level, state],
  );

  return useMemo(
    () => ({ phase, level, state, viewModel, error, reload, restart }),
    [phase, level, state, viewModel, error, reload, restart],
  );
}
