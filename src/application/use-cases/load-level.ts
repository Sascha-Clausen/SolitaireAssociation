import { generateLevel } from '../../domain/generation/generate-level';
import {
  isGeneratedLevelId,
  parseGeneratedLevelId,
} from '../../domain/generation/generated-level-id';
import type { LevelDefinition } from '../../domain/models/level-definition';
import { initializeGameState } from '../../domain/services/game-initializer';
import { validateGameState } from '../../domain/services/game-state-validator';
import { LevelGenerationFailedError, LevelNotFoundError } from '../errors';
import type {
  GameSessionLoadResult,
  PersistenceFailure,
  SessionLogger,
} from '../game-session-types';
import { readSave, type SaveRead } from '../persistence';
import type { GameRepository } from '../ports/game-repository';
import type { LevelRepository } from '../ports/level-repository';
import type { WordBankRepository } from '../ports/word-bank-repository';
import { freshGeneratedGame } from './create-generated-game';

export type LoadLevelDependencies = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly wordBank: WordBankRepository;
  readonly logger?: SessionLogger;
};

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
 * Makes a level again from the seed and difficulty in its ID: one seed, nothing avoided, as
 * `createGeneratedGame` first made it. A custom ID has no preset to rebuild from, so it is not found.
 */
async function rebuildGeneratedLevel(
  wordBank: WordBankRepository,
  levelId: string,
  failures: readonly PersistenceFailure[],
): Promise<GameSessionLoadResult> {
  const parsed = parseGeneratedLevelId(levelId);
  if (parsed === null) {
    throw new LevelNotFoundError(levelId);
  }

  const { seed, mode } = parsed;
  if (mode === 'custom') {
    // A custom level has no preset to rebuild from: its settings are kept only in its save.
    throw new LevelNotFoundError(levelId);
  }

  const generated = generateLevel(seed, mode, await wordBank.load());
  if (!generated.ok) {
    throw new LevelGenerationFailedError(mode, generated.reason);
  }

  return { ...freshGeneratedGame(generated.level, seed, mode), restored: false, failures };
}

/**
 * Loads a level and restores its save when the save is valid for that level.
 *
 * A generated level has no file and never reaches the level repository: it is restored from the
 * definition in its save, or else rebuilt from its ID and started fresh. A shipped level comes from
 * the level repository, and a missing, corrupted, or level-mismatched save falls back to a fresh
 * game. A storage read failure counts as a missing save but is surfaced to the caller.
 *
 * Throws `LevelNotFoundError` for an unknown or malformed ID, and `LevelGenerationFailedError` when
 * a rebuild makes no level.
 */
export async function loadLevel(
  dependencies: LoadLevelDependencies,
  levelId: string,
): Promise<GameSessionLoadResult> {
  if (isGeneratedLevelId(levelId)) {
    const { saved, failures } = await readSave(dependencies);
    if (saved?.level.id === levelId) {
      const { level, generation, state } = saved;
      return { level, generation, state, restored: true, failures };
    }

    return rebuildGeneratedLevel(dependencies.wordBank, levelId, failures);
  }

  const level = await dependencies.levels.load(levelId);
  if (level === null) {
    throw new LevelNotFoundError(levelId);
  }

  return startShippedLevel(level, await readSave(dependencies), dependencies.logger);
}
