import { initializeGameState } from '../../domain/services/game-initializer';
import { validateGameState } from '../../domain/services/game-state-validator';
import { LevelNotFoundError } from '../errors';
import type {
  GameSessionLoadResult,
  PersistenceFailure,
  SessionLogger,
} from '../game-session-types';
import { reportPersistenceFailure } from '../persistence';
import type { GameRepository } from '../ports/game-repository';
import type { LevelRepository } from '../ports/level-repository';

export type LoadLevelDependencies = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

/**
 * Loads a level and restores its save when the save is valid for that level.
 *
 * A missing, corrupted, or level-mismatched save falls back to a fresh game. A storage read
 * failure also falls back to a fresh game but is surfaced to the caller.
 */
export async function loadLevel(
  dependencies: LoadLevelDependencies,
  levelId: string,
): Promise<GameSessionLoadResult> {
  const level = await dependencies.levels.load(levelId);
  if (level === null) {
    throw new LevelNotFoundError(levelId);
  }

  const failures: PersistenceFailure[] = [];
  let saved: unknown = null;
  try {
    saved = await dependencies.games.load();
  } catch (error) {
    failures.push(reportPersistenceFailure(dependencies.logger, 'loadGame', error));
  }

  if (saved !== null) {
    const validation = validateGameState(saved, level);
    if (validation.ok) {
      return { level, state: validation.state, restored: true, failures };
    }

    dependencies.logger?.warn(
      'Discarded an invalid saved game and started the level fresh.',
      validation.issues,
    );
  }

  return {
    level,
    state: initializeGameState(level),
    restored: false,
    failures,
  };
}
