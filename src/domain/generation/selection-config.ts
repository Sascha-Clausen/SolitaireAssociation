import type { GeneratedMode } from './generated-level-id';

/**
 * The knobs of solver-based level selection (`docs/generation.md` §4). Change them here to
 * experiment.
 */

/** Solver branches per candidate level, counting every fork at a choice point. */
export const BRANCH_LIMIT = 10;

/** Candidate levels generated and solved per request; the most interesting one is kept. */
export const CANDIDATE_LIMIT = 10;

/** Where candidates that no solver branch solved rank: before or after the solved ones. */
export type UnsolvedRank = 'first' | 'last';

/** The rank `selectMostInterestingLevel` uses when none is given. */
export const UNSOLVED_RANK: UnsolvedRank = 'last';

export type ModeSelection = {
  /** The most candidates the mode ever compares, whatever the candidate limit is. */
  readonly maxCandidates: number;
  readonly unsolvedRank: UnsolvedRank;
};

/**
 * How each mode picks its level. Easy plays the first level made. Medium and Hard prefer a level
 * the near-random solver could not solve, so playing without a plan does not win it
 * (`docs/adr/0052-each-difficulty-picks-its-level-its-own-way.md`).
 */
export const MODE_SELECTION: Readonly<Record<GeneratedMode, ModeSelection>> = {
  easy: { maxCandidates: 1, unsolvedRank: 'last' },
  medium: { maxCandidates: Number.POSITIVE_INFINITY, unsolvedRank: 'first' },
  hard: { maxCandidates: Number.POSITIVE_INFINITY, unsolvedRank: 'first' },
  custom: { maxCandidates: Number.POSITIVE_INFINITY, unsolvedRank: UNSOLVED_RANK },
};

/** Seeds tried for one request before it fails (`docs/level-format.md` §9). */
export const SEEDS_PER_REQUEST = 50;

/** How long a quick play request may search: it keeps the best level found by then. */
export const QUICK_PLAY_TIME_LIMIT_MS = 3000;

/** The default for how long the Custom search may run: it keeps the best level found by then. */
export const CUSTOM_TIME_LIMIT_MS = 5000;
