import {
  scoreCandidate,
  selectMostInterestingLevel,
  type SelectionCandidate,
} from '@/domain/generation/level-selection';
import {
  CANDIDATE_LIMIT,
  MODE_SELECTION,
  UNSOLVED_RANK,
} from '@/domain/generation/selection-config';
import type { SolverResult } from '@/domain/generation/solver';

function candidate(
  name: string,
  lowerBound: number,
  result: Partial<SolverResult>,
): SelectionCandidate & { readonly name: string } {
  return {
    name,
    lowerBound,
    solver: {
      branches: [],
      solvedCount: 0,
      minSolvedMoves: null,
      deadEndCount: 0,
      outOfMovesCount: 0,
      bestProgress: 0,
      solution: null,
      ...result,
    },
  };
}

const solved = (name: string, lowerBound: number, minSolvedMoves: number, deadEnds = 0) =>
  candidate(name, lowerBound, { solvedCount: 1, minSolvedMoves, deadEndCount: deadEnds });
const unsolved = (name: string, deadEnds: number, bestProgress: number) =>
  candidate(name, 100, { deadEndCount: deadEnds, bestProgress });

const names = (ranked: readonly { readonly candidate: { readonly name: string } }[]) =>
  ranked.map((entry) => entry.candidate.name);

describe('level selection', () => {
  it('has 10 candidates and ranks unsolved candidates last by default', () => {
    expect(CANDIDATE_LIMIT).toBe(10);
    expect(UNSOLVED_RANK).toBe('last');
  });

  it('compares one level on Easy, and ranks unsolved levels first on Medium and Hard only', () => {
    expect(MODE_SELECTION).toEqual({
      easy: { maxCandidates: 1, unsolvedRank: 'last' },
      medium: { maxCandidates: Number.POSITIVE_INFINITY, unsolvedRank: 'first' },
      hard: { maxCandidates: Number.POSITIVE_INFINITY, unsolvedRank: 'first' },
      custom: { maxCandidates: Number.POSITIVE_INFINITY, unsolvedRank: 'last' },
    });
  });

  it('scores the fewest solved moves relative to the lower bound', () => {
    expect(scoreCandidate(solved('a', 100, 130, 2))).toEqual({
      solved: true,
      relativeMoves: 1.3,
      deadEnds: 2,
      bestProgress: 0,
    });
    expect(scoreCandidate(unsolved('b', 3, 40)).relativeMoves).toBeNull();
  });

  it('ranks a higher relative move count first, not the higher raw count', () => {
    const { best, ranked } = selectMostInterestingLevel([
      solved('long', 200, 220),
      solved('detour', 100, 140),
      solved('short', 100, 105),
    ]);

    expect(best.name).toBe('detour');
    expect(names(ranked)).toEqual(['detour', 'long', 'short']);
  });

  it('breaks a tie on relative moves with more dead ends', () => {
    const { best } = selectMostInterestingLevel([
      solved('calm', 100, 120, 1),
      solved('tricky', 100, 120, 4),
    ]);

    expect(best.name).toBe('tricky');
  });

  it('keeps the first generated candidate on a full tie', () => {
    const { best } = selectMostInterestingLevel([
      solved('first', 100, 120),
      solved('second', 50, 60),
    ]);

    expect(best.name).toBe('first');
  });

  it('puts unsolved candidates last by default, ordered by dead ends then progress', () => {
    const { ranked } = selectMostInterestingLevel([
      unsolved('stuck', 2, 10),
      solved('solved', 100, 101),
      unsolved('stuck-often', 5, 3),
      unsolved('stuck-late', 2, 30),
    ]);

    expect(names(ranked)).toEqual(['solved', 'stuck-often', 'stuck-late', 'stuck']);
  });

  it('puts unsolved candidates first when asked', () => {
    const { best, ranked } = selectMostInterestingLevel(
      [solved('solved', 100, 180), unsolved('stuck', 0, 1)],
      { unsolvedRank: 'first' },
    );

    expect(best.name).toBe('stuck');
    expect(names(ranked)).toEqual(['stuck', 'solved']);
  });

  it('returns every candidate with its score', () => {
    const { ranked } = selectMostInterestingLevel([solved('a', 100, 110), unsolved('b', 1, 1)]);

    expect(ranked).toHaveLength(2);
    expect(ranked[0].score.relativeMoves).toBeCloseTo(1.1);
  });

  it('throws on an empty list', () => {
    expect(() => selectMostInterestingLevel([])).toThrow();
  });
});
