import { GENERATOR_VERSION, type Difficulty } from '../../domain/generation/difficulty-config';
import type { GeneratedMode } from '../../domain/generation/generated-level-id';
import type { GenerationFailureReason } from '../../domain/generation/generate-level';
import type { LevelDefinition } from '../../domain/models/level-definition';
import { initializeGameState } from '../../domain/services/game-initializer';
import { LevelGenerationFailedError } from '../errors';
import type { SessionLogger } from '../game-session-types';
import type { NewGameHolder } from '../new-game-holder';
import type { GameRepository, GameSaveV2 } from '../ports/game-repository';
import type { GenerationClock } from '../ports/generation-clock';
import type { SeedSource } from '../ports/seed-source';
import type { WordBankRepository } from '../ports/word-bank-repository';
import { loadAvoidCategories, searchCandidates, throwIfCancelled } from './search-candidates';
import { bestCandidate, type SelectionSettings } from './select-level';
import { startNewGame } from './start-new-game';

export type CreateGeneratedGameDependencies = {
  readonly games: GameRepository;
  readonly wordBank: WordBankRepository;
  readonly seedSource: SeedSource;
  readonly clock: GenerationClock;
  readonly logger?: SessionLogger;
  /** Hands the new game to the session that opens it. The app always passes one. */
  readonly newGames?: NewGameHolder;
  readonly selection?: SelectionSettings;
  /** How long a request may search; defaults to `QUICK_PLAY_TIME_LIMIT_MS`. */
  readonly timeLimitMs?: number;
  /** Seeds drawn at most per request; defaults to `SEEDS_PER_REQUEST`. */
  readonly seedsPerRequest?: number;
};

export type CreateGeneratedGameResult = {
  readonly levelId: string;
};

/** Seeds tried for one request before it fails (`docs/level-format.md` §9). */
export const SEEDS_PER_REQUEST = 50;

/** How long a quick play request may search: it keeps the best level found by then. */
export const QUICK_PLAY_TIME_LIMIT_MS = 3000;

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
 * Generates candidate levels from new seeds and starts the most interesting as a fresh game: it is
 * held for the session that opens it, and its save is started, not waited for. The saved level's
 * categories are left out where the bank allows (`docs/level-format.md` §9.4). A request aborted
 * through `signal` before the save throws `GenerationCancelledError` and leaves the game save alone.
 */
export async function createGeneratedGame(
  dependencies: CreateGeneratedGameDependencies,
  difficulty: Difficulty,
  signal?: AbortSignal,
): Promise<CreateGeneratedGameResult> {
  const avoid = await loadAvoidCategories(dependencies);
  const wordBank = await dependencies.wordBank.load();
  let lastReason: GenerationFailureReason = 'NO_COMPATIBLE_CATEGORIES';
  const candidates = await searchCandidates(dependencies, {
    mode: difficulty,
    wordBank,
    avoid,
    selection: dependencies.selection,
    signal,
    timeLimitMs: dependencies.timeLimitMs ?? QUICK_PLAY_TIME_LIMIT_MS,
    seedCap: dependencies.seedsPerRequest ?? SEEDS_PER_REQUEST,
    onFailure: (reason) => {
      lastReason = reason;
    },
  });
  if (candidates.length === 0) {
    throw new LevelGenerationFailedError(difficulty, lastReason);
  }
  const { seed, level } = bestCandidate(candidates, dependencies.selection);

  throwIfCancelled(signal);
  return startNewGame(dependencies, freshGeneratedGame(level, seed, difficulty));
}
