import { replaySolution } from '@/domain/generation/replay-solution';
import { BRANCH_LIMIT } from '@/domain/generation/selection-config';
import { solveLevel } from '@/domain/generation/solver';
import {
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { generatedLevel } from '@tests/support/fixtures/generation';

/**
 * One slot. Each category's last word lies under the other category's card. Activating alpha
 * first uses up the draw pile and leaves no action; activating beta first leaves only draws.
 */
const CROSSED_SPEC: LevelSpec = {
  id: 'level-crossed',
  moves: 30,
  foundationSlots: 1,
  categories: [
    { id: 'alpha', name: 'Alpha', words: ['Apple', 'Avocado'] },
    { id: 'beta', name: 'Beta', words: ['Berry'] },
  ],
  tableau: [
    [wordCardId('beta', 'Berry'), categoryCardId('alpha')],
    [wordCardId('alpha', 'Apple'), categoryCardId('beta')],
  ],
  drawPile: [wordCardId('alpha', 'Avocado')],
};

describe('solveLevel, forking', () => {
  const key = (actions: readonly unknown[]) => JSON.stringify(actions);

  it('runs BRANCH_LIMIT branches by default', () => {
    const level = generatedLevel(3, 'hard');

    expect(solveLevel(level, { seed: 4 }).branches).toHaveLength(BRANCH_LIMIT);
    expect(BRANCH_LIMIT).toBe(10);
  });

  it('forks later branches at choice points, never repeating a path', () => {
    const level = generatedLevel(5, 'easy');

    const { branches } = solveLevel(level, { seed: 2, maxBranches: 6 });

    expect(branches).toHaveLength(6);
    expect(new Set(branches.map((branch) => key(branch.actions))).size).toBe(6);
  });

  it('stops forking when every option at every choice point has been tried', () => {
    const level = createLevelFromSpec(CROSSED_SPEC);

    const { branches } = solveLevel(level, { seed: 1, maxBranches: 50 });

    expect(branches.length).toBeGreaterThan(1);
    expect(branches.length).toBeLessThan(50);
    expect(new Set(branches.map((branch) => key(branch.actions))).size).toBe(branches.length);
  });

  it('reports the shortest solved branch as the solution', () => {
    const level = generatedLevel(1, 'easy');

    const result = solveLevel(level, { seed: 1, maxBranches: 10 });
    const solved = result.branches.filter((branch) => branch.outcome === 'SOLVED');

    expect(result.solvedCount).toBe(solved.length);
    expect(result.deadEndCount + result.outOfMovesCount + result.solvedCount).toBe(
      result.branches.length,
    );
    if (solved.length > 0) {
      expect(result.minSolvedMoves).toBe(Math.min(...solved.map((branch) => branch.movesUsed)));
      expect(replaySolution(level, result.solution ?? []).ok).toBe(true);
    }
  });

  it('asks shouldStop between branches and stops when it says so', () => {
    const level = generatedLevel(3, 'hard');
    let calls = 0;
    const shouldStop = () => {
      calls += 1;
      return calls >= 3;
    };

    const result = solveLevel(level, { seed: 4, maxBranches: 10, shouldStop });

    expect(result.branches).toHaveLength(3);
  });

  it('gives the same branches for the same seed', () => {
    const level = generatedLevel(2, 'medium');

    expect(solveLevel(level, { seed: 9, maxBranches: 5 })).toEqual(
      solveLevel(level, { seed: 9, maxBranches: 5 }),
    );
  });
});
