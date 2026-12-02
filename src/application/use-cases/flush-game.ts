import type { GameState } from '../../domain/models/game-state';
import type {
  GameSessionActionResult,
  PersistenceFailure,
  SessionLogger,
} from '../game-session-types';
import { saveGameState } from '../persistence';
import type { GameRepository } from '../ports/game-repository';

export type FlushGameDependencies = {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

/**
 * Saves the active state immediately. Used by the AppState background flush.
 */
export async function flushGame(
  dependencies: FlushGameDependencies,
  state: GameState,
): Promise<GameSessionActionResult> {
  const failure = await saveGameState(dependencies.games, state, dependencies.logger);
  const failures: PersistenceFailure[] = failure ? [failure] : [];

  return { state, outcome: null, rejection: null, failures };
}
