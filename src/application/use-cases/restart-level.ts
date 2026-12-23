import { initializeGameState } from '../../domain/services/game-initializer';
import type { GameSessionActionResult, SessionLogger } from '../game-session-types';
import { saveGame } from '../persistence';
import type { ActiveGame, GameRepository } from '../ports/game-repository';

export type RestartLevelDependencies = {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

/**
 * Rebuilds the level from its immutable definition and saves the fresh state. Completed-level
 * progress is untouched because it lives in a separate repository.
 */
export function restartLevel(
  dependencies: RestartLevelDependencies,
  { level, generation }: ActiveGame,
): GameSessionActionResult {
  const state = initializeGameState(level);

  void saveGame(dependencies.games, { level, generation, state }, dependencies.logger);

  return { state, outcome: null, rejection: null };
}
