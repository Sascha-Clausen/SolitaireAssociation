import type { GameAction } from '../../domain/models/game-action';
import type { LevelDefinition } from '../../domain/models/level-definition';
import type { GeneratedMode } from '../../domain/generation/generated-level-id';
import { measureLevel } from '../../domain/generation/generate-level';
import { selectMostInterestingLevel } from '../../domain/generation/level-selection';
import {
  BRANCH_LIMIT,
  CANDIDATE_LIMIT,
  MODE_SELECTION,
  type UnsolvedRank,
} from '../../domain/generation/selection-config';
import { solveLevel, type SolverResult } from '../../domain/generation/solver';

/** Overrides of the selection knobs in `selection-config.ts`, for tests and measurement. */
export type SelectionSettings = {
  readonly candidates?: number;
  readonly branches?: number;
  /** Without it, the mode's own rank applies (`MODE_SELECTION`). */
  readonly unsolvedRank?: UnsolvedRank;
};

export type SolvedCandidate = {
  readonly seed: number;
  readonly level: LevelDefinition;
  readonly lowerBound: number;
  readonly solver: SolverResult;
};

/** The candidates to make for one request, never more than the mode compares. */
export function candidateLimit(
  mode: GeneratedMode,
  selection: SelectionSettings | undefined,
): number {
  return Math.min(selection?.candidates ?? CANDIDATE_LIMIT, MODE_SELECTION[mode].maxCandidates);
}

/** Solves a generated level, seeding the solver with the level's own seed. */
export function solveCandidate(
  seed: number,
  level: LevelDefinition,
  witness: readonly GameAction[],
  selection: SelectionSettings | undefined,
  shouldStop?: () => boolean,
): SolvedCandidate {
  return {
    seed,
    level,
    lowerBound: measureLevel(level, witness).lowerBound,
    solver: solveLevel(level, {
      seed,
      maxBranches: selection?.branches ?? BRANCH_LIMIT,
      shouldStop,
    }),
  };
}

/** The most interesting candidate (`docs/generation.md` §4.2). */
export function bestCandidate(
  mode: GeneratedMode,
  candidates: readonly SolvedCandidate[],
  selection: SelectionSettings | undefined,
): SolvedCandidate {
  return selectMostInterestingLevel(candidates, {
    unsolvedRank: selection?.unsolvedRank ?? MODE_SELECTION[mode].unsolvedRank,
  }).best;
}
