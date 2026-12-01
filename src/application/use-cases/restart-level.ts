import type { LevelDefinition } from '../../domain/models/level-definition';
import { initializeGameState } from '../../domain/services/game-initializer';
import type {
  GameSessionActionResult,
  PersistenceFailure,
  SessionLogger,
} from '../game-session-types';
import { saveGameState } from '../persistence';
import type { GameRepository } from '../ports/game-repository';

export type RestartLevelDependencies = {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

/**
 * Rebuilds the level from its immutable definition and saves the fresh state. Completed-level
 * progress is untouched because it lives in a separate repository.
 */
export async function restartLevel(
  dependencies: RestartLevelDependencies,
  level: LevelDefinition,
): Promise<GameSessionActionResult> {
  const state = initializeGameState(level);
  const failures: PersistenceFailure[] = [];

  const saveFailure = await saveGameState(dependencies.games, state, dependencies.logger);
  if (saveFailure) {
    failures.push(saveFailure);
  }

  return {
    state,
    outcome: null,
    rejection: null,
    failures,
  };
}
