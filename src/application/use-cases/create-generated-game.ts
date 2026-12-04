import { GENERATOR_VERSION, type Difficulty } from '../../domain/generation/difficulty-config';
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
  difficulty: Difficulty,
): GameSaveV2 {
  return {
    level,
    generation: { seed, difficulty, generatorVersion: GENERATOR_VERSION },
    state: initializeGameState(level),
  };
}

type SeededLevel = { readonly seed: number; readonly level: LevelDefinition };

const reusesAny = (level: LevelDefinition, avoid: readonly string[]) =>
  level.categories.some((category) => avoid.includes(category.id));

/**
 * Draws seeds until one makes a level that uses none of the `avoid` categories. Levels are made
 * avoiding nothing, so the seed and difficulty in the ID always rebuild the same level. When no
 * seed avoids them, the first level made is used; when no seed makes a level, this throws with the
 * last seed's reason.
 */
function generateFromNewSeeds(
  seedSource: SeedSource,
  difficulty: Difficulty,
  wordBank: WordBank,
  avoid: readonly string[],
): SeededLevel {
  let firstMade: SeededLevel | null = null;

  for (let draw = 1; ; draw += 1) {
    const seed = seedSource() >>> 0;
    const generated = generateLevel(seed, difficulty, wordBank);
    if (generated.ok && !reusesAny(generated.level, avoid)) {
      return { seed, level: generated.level };
    }
    if (generated.ok) {
      firstMade ??= { seed, level: generated.level };
    }
    if (draw === SEEDS_PER_REQUEST) {
      if (firstMade !== null) {
        return firstMade;
      }
      if (!generated.ok) {
        throw new LevelGenerationFailedError(difficulty, generated.reason);
      }
    }
  }
}

/**
 * Generates a level from a new seed and saves it as a fresh game. A level that reuses a category
 * of the saved level is passed over for the next seed (`docs/level-format.md` §11.4).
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
