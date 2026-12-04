import { isGeneratedLevelId } from '../../domain/generation/generated-level-id';
import type { LevelDefinition } from '../../domain/models/level-definition';
import { initializeGameState } from '../../domain/services/game-initializer';
import { validateGameState } from '../../domain/services/game-state-validator';
import { LevelNotFoundError } from '../errors';
import type {
  GameSessionLoadResult,
  PersistenceFailure,
  SessionLogger,
} from '../game-session-types';
import { reportPersistenceFailure } from '../persistence';
import type { GameRepository, GameSaveV2 } from '../ports/game-repository';
import type { LevelRepository } from '../ports/level-repository';

export type LoadLevelDependencies = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

type SaveRead = {
  readonly saved: GameSaveV2 | null;
  readonly failures: readonly PersistenceFailure[];
};

async function readSave(dependencies: LoadLevelDependencies): Promise<SaveRead> {
  try {
    return { saved: await dependencies.games.load(), failures: [] };
  } catch (error) {
    return {
      saved: null,
      failures: [reportPersistenceFailure(dependencies.logger, 'loadGame', error)],
    };
  }
}

function startShippedLevel(
  level: LevelDefinition,
  { saved, failures }: SaveRead,
  logger: SessionLogger | undefined,
): GameSessionLoadResult {
  if (saved !== null) {
    const validation = validateGameState(saved.state, level);
    if (validation.ok) {
      return { level, generation: null, state: validation.state, restored: true, failures };
    }

    logger?.warn('Discarded an invalid saved game and started the level fresh.', validation.issues);
  }

  return {
    level,
    generation: null,
    state: initializeGameState(level),
    restored: false,
    failures,
  };
}

/**
 * Loads a level and restores its save when the save is valid for that level.
 *
 * A generated level has no file: it is restored from the definition in its save. A shipped level
 * comes from the level repository, and a missing, corrupted, or level-mismatched save falls back
 * to a fresh game. A storage read failure counts as a missing save but is surfaced to the caller.
 */
export async function loadLevel(
  dependencies: LoadLevelDependencies,
  levelId: string,
): Promise<GameSessionLoadResult> {
  let read: SaveRead | null = null;
  if (isGeneratedLevelId(levelId)) {
    read = await readSave(dependencies);
    if (read.saved?.level.id === levelId) {
      const { level, generation, state } = read.saved;
      return { level, generation, state, restored: true, failures: read.failures };
    }
  }

  const level = await dependencies.levels.load(levelId);
  if (level === null) {
    throw new LevelNotFoundError(levelId);
  }

  return startShippedLevel(level, read ?? (await readSave(dependencies)), dependencies.logger);
}
