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
