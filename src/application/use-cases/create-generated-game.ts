import { GENERATOR_VERSION, type Difficulty } from '../../domain/generation/difficulty-config';
import type { GeneratedMode } from '../../domain/generation/generated-level-id';
import {
  generateLevel,
  type GenerationFailureReason,
} from '../../domain/generation/generate-level';
import type { WordBank } from '../../domain/generation/word-bank';
import type { LevelDefinition } from '../../domain/models/level-definition';
import { initializeGameState } from '../../domain/services/game-initializer';
import { LevelGenerationFailedError } from '../errors';
import type { PersistenceFailure, SessionLogger } from '../game-session-types';
import { readSave, saveGame } from '../persistence';
import type { GameRepository, GameSaveV2 } from '../ports/game-repository';
import type { GenerationClock } from '../ports/generation-clock';
import type { SeedSource } from '../ports/seed-source';
import type { WordBankRepository } from '../ports/word-bank-repository';
import {
  bestCandidate,
  candidateLimit,
  solveCandidate,
  type SelectionSettings,
  type SolvedCandidate,
} from './select-level';

export type CreateGeneratedGameDependencies = {
  readonly games: GameRepository;
  readonly wordBank: WordBankRepository;
  readonly seedSource: SeedSource;
  readonly clock: GenerationClock;
  readonly logger?: SessionLogger;
  readonly selection?: SelectionSettings;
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

/**
 * Draws seeds until `candidateLimit` of them make a level, or `SEEDS_PER_REQUEST` seeds are drawn,
 * and solves each level. Levels are generated with `avoid` so the generator leaves those
 * categories out when the rest of the bank can fill the level. Yields to the UI between seeds.
 * When no seed makes a level, this throws with the last seed's reason.
 */
async function generateCandidates(
  dependencies: Pick<CreateGeneratedGameDependencies, 'seedSource' | 'clock' | 'selection'>,
  difficulty: Difficulty,
  wordBank: WordBank,
  avoid: readonly string[],
): Promise<SolvedCandidate[]> {
  const limit = candidateLimit(dependencies.selection);
  const candidates: SolvedCandidate[] = [];
  let lastReason: GenerationFailureReason = 'NO_COMPATIBLE_CATEGORIES';
  for (let draw = 1; ; draw += 1) {
    const seed = dependencies.seedSource() >>> 0;
    const generated = generateLevel(seed, difficulty, wordBank, { avoid });
    if (generated.ok) {
      candidates.push(
        solveCandidate(seed, generated.level, generated.solution, dependencies.selection),
      );
    } else {
      lastReason = generated.reason;
    }
    if (candidates.length >= limit || draw === SEEDS_PER_REQUEST) {
      if (candidates.length === 0) {
        throw new LevelGenerationFailedError(difficulty, lastReason);
      }
      return candidates;
    }
    await dependencies.clock.yield();
  }
}

/**
 * Generates candidate levels from new seeds and saves the most interesting as a fresh game. The saved level's categories are
 * left out where the bank allows (`docs/level-format.md` §11.4).
 */
export async function createGeneratedGame(
  dependencies: CreateGeneratedGameDependencies,
  difficulty: Difficulty,
): Promise<CreateGeneratedGameResult> {
  const { saved, failures } = await readSave(dependencies);
  const avoid = saved?.level.categories.map((category) => category.id) ?? [];
  const wordBank = await dependencies.wordBank.load();
  const candidates = await generateCandidates(dependencies, difficulty, wordBank, avoid);
  const { seed, level } = bestCandidate(candidates, dependencies.selection);

  const saveFailure = await saveGame(
    dependencies.games,
    freshGeneratedGame(level, seed, difficulty),
    dependencies.logger,
  );

  return { levelId: level.id, failures: saveFailure ? [...failures, saveFailure] : failures };
}
