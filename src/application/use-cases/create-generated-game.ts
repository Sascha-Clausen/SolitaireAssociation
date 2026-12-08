import { GENERATOR_VERSION, type Difficulty } from '../../domain/generation/difficulty-config';
import type { GeneratedMode } from '../../domain/generation/generated-level-id';
import { generateLevel } from '../../domain/generation/generate-level';
import type { WordBank } from '../../domain/generation/word-bank';
import type { LevelDefinition } from '../../domain/models/level-definition';
import { initializeGameState } from '../../domain/services/game-initializer';
import { LevelGenerationFailedError } from '../errors';
import type { PersistenceFailure, SessionLogger } from '../game-session-types';
import { readSave, saveGame } from '../persistence';
import type { GameRepository, GameSaveV2 } from '../ports/game-repository';
import type { SeedSource } from '../ports/seed-source';
import type { WordBankRepository } from '../ports/word-bank-repository';

export type CreateGeneratedGameDependencies = {
  readonly games: GameRepository;
  readonly wordBank: WordBankRepository;
  readonly seedSource: SeedSource;
  readonly logger?: SessionLogger;
};

export type CreateGeneratedGameResult = {
  readonly levelId: string;
  readonly failures: readonly PersistenceFailure[];
};

/** Seeds tried for one request before it fails (`docs/level-format.md` §11). */
export const SEEDS_PER_REQUEST = 50;

/** The game not yet played on the level that this seed and difficulty made. */
export function freshGeneratedGame(
  level: LevelDefinition,
  seed: number,
  mode: GeneratedMode,
): GameSaveV2 {
  return {
    level,
    generation: { seed, difficulty: mode, generatorVersion: GENERATOR_VERSION },
    state: initializeGameState(level),
  };
}

type SeededLevel = { readonly seed: number; readonly level: LevelDefinition };

/**
 * Draws seeds until one makes a level, generated with `avoid` so the generator leaves those
 * categories out when the rest of the bank can fill the level. When no seed makes a level, this
 * throws with the last seed's reason.
 */
function generateFromNewSeeds(
  seedSource: SeedSource,
  difficulty: Difficulty,
  wordBank: WordBank,
  avoid: readonly string[],
): SeededLevel {
  for (let draw = 1; ; draw += 1) {
    const seed = seedSource() >>> 0;
    const generated = generateLevel(seed, difficulty, wordBank, { avoid });
    if (generated.ok) {
      return { seed, level: generated.level };
    }
    if (draw === SEEDS_PER_REQUEST) {
      throw new LevelGenerationFailedError(difficulty, generated.reason);
    }
  }
}

/**
 * Generates a level from a new seed and saves it as a fresh game. The saved level's categories are
 * left out where the bank allows (`docs/level-format.md` §11.4).
 */
export async function createGeneratedGame(
  dependencies: CreateGeneratedGameDependencies,
  difficulty: Difficulty,
): Promise<CreateGeneratedGameResult> {
  const { saved, failures } = await readSave(dependencies);
  const avoid = saved?.level.categories.map((category) => category.id) ?? [];
  const wordBank = await dependencies.wordBank.load();
  const { seed, level } = generateFromNewSeeds(
    dependencies.seedSource,
    difficulty,
    wordBank,
    avoid,
  );

  const saveFailure = await saveGame(
    dependencies.games,
    freshGeneratedGame(level, seed, difficulty),
    dependencies.logger,
  );

  return { levelId: level.id, failures: saveFailure ? [...failures, saveFailure] : failures };
}
