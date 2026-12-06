import { collectActiveCardIds } from '@/domain/rules/accessibility';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { validateGameState } from '@/domain/services/game-state-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { categoryId, createEngineFixture, engineSolution } from '@tests/support/fixtures/engine';

describe('full scripted level', () => {
  it('plays from initialization to LEVEL_COMPLETED within the move budget', () => {
    const { level, state: initial } = createEngineFixture();
    const solution = engineSolution();
    let state = initial;
    let finalOutcome: ReturnType<typeof gameReducer>['outcome'] | undefined;

    for (const action of solution) {
      const validation = validateGameAction(state, action);
      expect(validation.ok).toBe(true);
      if (!validation.ok) {
        throw new Error(`Scripted action rejected: ${validation.rejection.code}`);
      }

      const movesBefore = state.movesRemaining;
      const result = gameReducer(state, validation.action);
      state = result.state;
      finalOutcome = result.outcome;

      expect(state.movesRemaining).toBe(movesBefore - 1);
      expect(validateGameState(state, level).ok).toBe(true);
    }

    expect(state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    expect(state.movesRemaining).toBe(initial.movesRemaining - solution.length);
    expect(state.completedCategoryIds).toEqual([
      categoryId('flowers'),
      categoryId('pets'),
      categoryId('colors'),
    ]);
    expect(finalOutcome).toEqual({
      kind: 'CATEGORY_COMPLETED',
      categoryId: categoryId('colors'),
      levelCompleted: true,
    });

    expect(collectActiveCardIds(state)).toEqual([]);
    expect(state.drawPile).toEqual([]);
    expect(state.wastePile).toEqual([]);
    expect(state.foundation).toEqual([
      { categoryCardId: null, assignedWordIds: [] },
      { categoryCardId: null, assignedWordIds: [] },
    ]);
    expect(state.removedCardIds).toHaveLength(level.cards.length);
  });

  it('rejects every gameplay action after completion', () => {
    const { state: initial } = createEngineFixture();
    let state = initial;

    for (const action of engineSolution()) {
      const validation = validateGameAction(state, action);
      if (!validation.ok) {
        throw new Error(`Scripted action rejected: ${validation.rejection.code}`);
      }
      state = gameReducer(state, validation.action).state;
    }

    for (const action of [
      { type: 'DRAW_CARD' },
      { type: 'RECYCLE_WASTE' },
      { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 0 },
      { type: 'GRANT_MOVES', amount: 5 },
    ] as const) {
      const result = validateGameAction(state, action);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.rejection.code).toBe('LEVEL_COMPLETED');
      }
    }
  });
});
