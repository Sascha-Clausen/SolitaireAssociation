import { UNSOLVED_RANK, type UnsolvedRank } from './selection-config';
import type { SolverResult } from './solver';

/**
 * Picks the most interesting of several generated levels from their solver results
 * (`docs/generation.md` §4.2).
 */

export type SelectionCandidate = {
  /** The level's lower bound on moves (`measureLevel`). */
  readonly lowerBound: number;
  readonly solver: SolverResult;
};

export type CandidateScore = {
  readonly solved: boolean;
  /** The fewest solved moves divided by the lower bound, or null when no branch solved it. */
  readonly relativeMoves: number | null;
  readonly deadEnds: number;
  readonly bestProgress: number;
};

export type RankedCandidate<T extends SelectionCandidate> = {
  readonly candidate: T;
  readonly score: CandidateScore;
};

export type SelectionOptions = {
  readonly unsolvedRank?: UnsolvedRank;
};

export function scoreCandidate(candidate: SelectionCandidate): CandidateScore {
  const { solver } = candidate;
  return {
    solved: solver.minSolvedMoves !== null,
    relativeMoves:
      solver.minSolvedMoves === null ? null : solver.minSolvedMoves / candidate.lowerBound,
    deadEnds: solver.deadEndCount,
    bestProgress: solver.bestProgress,
  };
}

/**
 * Ranks the candidates, best first, and returns the best with every ranked candidate. Solved
 * candidates rank by relative moves, then dead ends; unsolved ones by dead ends, then progress.
 * `unsolvedRank` puts the unsolved group before or after the solved one. A full tie keeps the
 * generation order.
 */
export function selectMostInterestingLevel<T extends SelectionCandidate>(
  candidates: readonly T[],
  options: SelectionOptions = {},
): { readonly best: T; readonly ranked: readonly RankedCandidate<T>[] } {
  if (candidates.length === 0) {
    throw new Error('selectMostInterestingLevel needs at least one candidate.');
  }
  const unsolvedFirst = (options.unsolvedRank ?? UNSOLVED_RANK) === 'first';

  const ranked = candidates
    .map((candidate, index) => {
      const score = scoreCandidate(candidate);
      return { candidate, score, index, relativeMoves: score.relativeMoves ?? 0 };
    })
    .sort((a, b) => {
      if (a.score.solved !== b.score.solved) {
        return a.score.solved === unsolvedFirst ? 1 : -1;
      }
      const keys = a.score.solved
        ? [b.relativeMoves - a.relativeMoves, b.score.deadEnds - a.score.deadEnds]
        : [b.score.deadEnds - a.score.deadEnds, b.score.bestProgress - a.score.bestProgress];
      return keys.find((key) => key !== 0) ?? a.index - b.index;
    })
    .map(({ candidate, score }) => ({ candidate, score }));

  return { best: ranked[0].candidate, ranked };
}
