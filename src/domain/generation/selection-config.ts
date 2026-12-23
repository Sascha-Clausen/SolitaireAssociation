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

export const UNSOLVED_RANK: UnsolvedRank = 'last';

/** Seeds tried for one request before it fails (`docs/level-format.md` §9). */
export const SEEDS_PER_REQUEST = 50;

/** How long a quick play request may search: it keeps the best level found by then. */
export const QUICK_PLAY_TIME_LIMIT_MS = 3000;

/** The default for how long the Custom search may run: it keeps the best level found by then. */
export const CUSTOM_TIME_LIMIT_MS = 5000;
