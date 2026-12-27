import type { DifficultyConfig } from '../../domain/generation/difficulty-config';
import type { GeneratedMode } from '../../domain/generation/generated-level-id';
import {
  generateLevel,
  type AttemptReport,
  type GenerationFailureReason,
} from '../../domain/generation/generate-level';
import type { WordBank } from '../../domain/generation/word-bank';
import { GenerationCancelledError } from '../errors';
import type { SessionLogger } from '../game-session-types';
import { readSave } from '../persistence';
import type { GameRepository } from '../ports/game-repository';
import type { GenerationClock } from '../ports/generation-clock';
import type { SeedSource } from '../ports/seed-source';
import {
  candidateLimit,
  solveCandidate,
  type SelectionSettings,
  type SolvedCandidate,
} from './select-level';

export type CandidateSearchDependencies = {
  readonly seedSource: SeedSource;
  readonly clock: GenerationClock;
};

export type CandidateSearchOptions = {
  readonly mode: GeneratedMode;
  readonly wordBank: WordBank;
  /** Category IDs the generator leaves out where the bank allows. */
  readonly avoid: readonly string[];
  /** Replaces the mode's preset config; required for `custom`. */
  readonly config?: DifficultyConfig;
  readonly selection?: SelectionSettings;
  readonly timeLimitMs: number;
  /** Seeds drawn at most; without it only the time limit and the candidate limit stop the search. */
  readonly seedCap?: number;
  readonly onAttempt?: (report: AttemptReport) => void;
  /** Called with the reason when a seed makes no level. */
  readonly onFailure?: (reason: GenerationFailureReason) => void;
  /** Aborted when the caller no longer wants the level. */
  readonly signal?: AbortSignal;
};

/** Throws `GenerationCancelledError` once the request is aborted. */
export function throwIfCancelled(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    throw new GenerationCancelledError();
  }
}

/**
 * Draws seeds until `candidateLimit` of them make a level, the seed cap is reached or the time
 * limit has passed, and solves each level; the solver stops between branches once the time is up.
 * Yields to the UI between seeds. Returns no candidates when no seed made a level, and throws
 * `GenerationCancelledError` before the next seed once `signal` is aborted.
 */
export async function searchCandidates(
  dependencies: CandidateSearchDependencies,
  options: CandidateSearchOptions,
): Promise<SolvedCandidate[]> {
  const { mode, wordBank, avoid, config, selection, timeLimitMs, seedCap } = options;
  const limit = candidateLimit(mode, selection);
  const started = dependencies.clock.now();
  const timeIsUp = () => dependencies.clock.now() - started >= timeLimitMs;
  const candidates: SolvedCandidate[] = [];
  for (let draw = 1; ; draw += 1) {
    throwIfCancelled(options.signal);
    const seed = dependencies.seedSource() >>> 0;
    const generated = generateLevel(seed, mode, wordBank, {
      avoid,
      config,
      onAttempt: options.onAttempt,
    });
    if (generated.ok) {
      candidates.push(
        solveCandidate(seed, generated.level, generated.solution, selection, timeIsUp),
      );
    } else {
      options.onFailure?.(generated.reason);
    }
    if (candidates.length >= limit || (seedCap !== undefined && draw >= seedCap) || timeIsUp()) {
      return candidates;
    }
    await dependencies.clock.yield();
  }
}

/** The category IDs of the active save's level, to leave out of the next level. */
export async function loadAvoidCategories(dependencies: {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
}): Promise<string[]> {
  const saved = await readSave(dependencies);
  return saved?.level.categories.map((category) => category.id) ?? [];
}
