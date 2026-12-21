import { replaySolution } from '@/domain/generation/replay-solution';
import { solveLevel } from '@/domain/generation/solver';
import {
  categoryCardId,
  createLevelFromSpec,
  createRecycleFixture,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { generatedLevel } from '@tests/support/fixtures/generation';
import { CHAIN_SPEC, TOP_LOCK_SPEC } from '@tests/support/fixtures/locks';

const PROGRESS_TYPES = ['ASSIGN_WORD', 'ACTIVATE_CATEGORY', 'DRAW_CARD', 'RECYCLE_WASTE'];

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

/** The crossed level plus a draw pile that never helps: draws are possible forever. */
const CROSSED_WITH_DRAWS_SPEC: LevelSpec = {
  ...CROSSED_SPEC,
  id: 'level-crossed-draws',
  moves: 200,
  categories: [...CROSSED_SPEC.categories, { id: 'delta', name: 'Delta', words: ['Dune'] }],
  tableau: [
    [categoryCardId('delta'), wordCardId('beta', 'Berry'), categoryCardId('alpha')],
    [wordCardId('alpha', 'Avocado'), wordCardId('alpha', 'Apple'), categoryCardId('beta')],
  ],
  drawPile: [wordCardId('delta', 'Dune')],
};

/** The crossed level with an empty column: one tableau move would solve it. */
const NEEDS_TABLEAU_MOVE_SPEC: LevelSpec = {
  ...CROSSED_SPEC,
  id: 'level-needs-tableau-move',
  tableau: [...CROSSED_SPEC.tableau, []],
};

describe('solveLevel, one branch', () => {
  it('solves a progress-only level, and its solution replays to a completed level', () => {
    const { level } = createRecycleFixture();

    const result = solveLevel(level, { seed: 7, maxBranches: 1 });

    expect(result.branches).toHaveLength(1);
    expect(result.branches[0].outcome).toBe('SOLVED');
    expect(result.solvedCount).toBe(1);
    expect(result.solution).not.toBeNull();
    expect(result.minSolvedMoves).toBe(result.solution?.length);
    expect(replaySolution(level, result.solution ?? []).ok).toBe(true);
  });

  it('uses only progress actions and assigns a matching word as soon as it can', () => {
    const { level } = createRecycleFixture();

    const { actions } = solveLevel(level, { seed: 3, maxBranches: 1 }).branches[0];

    expect(actions.every((action) => PROGRESS_TYPES.includes(action.type))).toBe(true);
    const activation = actions.findIndex((action) => action.type === 'ACTIVATE_CATEGORY');
    expect(actions[activation + 1]).toEqual({
      type: 'ASSIGN_WORD',
      cardId: wordCardId('letters', 'Delta'),
      slotIndex: 0,
    });
  });

  it('solves generated levels', () => {
    const level = generatedLevel(1, 'easy');

    const result = solveLevel(level, { seed: 1, maxBranches: 1 });

    expect(result.branches[0].movesUsed).toBeLessThanOrEqual(level.moves);
    expect(['SOLVED', 'DEAD_END', 'OUT_OF_MOVES']).toContain(result.branches[0].outcome);
    expect(result.branches[0].progress).toBeGreaterThan(0);
  });

  it.each([1, 2, 3, 4, 5, 6])(
    'records a dead end when no progress action is left or only draws remain (seed %i)',
    (seed) => {
      const level = createLevelFromSpec(CROSSED_SPEC);

      const result = solveLevel(level, { seed, maxBranches: 1 });

      expect(result.branches[0].outcome).toBe('DEAD_END');
      expect(result.deadEndCount).toBe(1);
      expect(result.solution).toBeNull();
      expect(result.minSolvedMoves).toBeNull();
    },
  );

  it('records a dead end after a full pass through draw pile and waste without progress', () => {
    const level = createLevelFromSpec(CROSSED_WITH_DRAWS_SPEC);

    const result = solveLevel(level, { seed: 1, maxBranches: 1 });

    expect(result.branches[0].outcome).toBe('DEAD_END');
    // At most one activation, then one draw and one recycle bring the state back.
    expect(result.branches[0].movesUsed).toBeLessThanOrEqual(6);
    expect(result.bestProgress).toBe(0);
  });

  it('stops a branch when the moves run out', () => {
    const { level } = createRecycleFixture();

    const result = solveLevel(level, { seed: 7, maxBranches: 1, maxMoves: 3 });

    expect(result.branches[0].outcome).toBe('OUT_OF_MOVES');
    expect(result.branches[0].movesUsed).toBe(3);
    expect(result.outOfMovesCount).toBe(1);
  });

  it('gives the same result for the same seed', () => {
    const level = generatedLevel(2, 'medium');

    expect(solveLevel(level, { seed: 9, maxBranches: 1 })).toEqual(
      solveLevel(level, { seed: 9, maxBranches: 1 }),
    );
  });

  it('does not solve a level that needs a tableau move', () => {
    const level = createLevelFromSpec(NEEDS_TABLEAU_MOVE_SPEC);

    expect(solveLevel(level, { seed: 1, maxBranches: 1 }).solvedCount).toBe(0);
  });
});

describe('solveLevel on levels with locks', () => {
  it.each([
    ['a lock whose keys lie under category cards', TOP_LOCK_SPEC],
    ['a chain of two locks', CHAIN_SPEC],
  ])('solves %s without calling it a dead end', (_name, spec) => {
    const level = createLevelFromSpec(spec);

    const result = solveLevel(level, { seed: 1, maxBranches: 20 });

    expect(result.solvedCount).toBeGreaterThan(0);
    expect(result.solution).not.toBeNull();
    expect(replaySolution(level, result.solution ?? []).ok).toBe(true);
  });
});
