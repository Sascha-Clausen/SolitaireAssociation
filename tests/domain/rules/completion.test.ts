import { isCategoryComplete, isLevelComplete, resolveGameStatus } from '@/domain/rules/completion';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  categoryCardId,
  categoryId,
  createFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';

const SPEC = {
  id: 'level-completion',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [categoryCardId('flowers'), wordCardId('flowers', 'Tulip')],
    [categoryCardId('pets'), wordCardId('pets', 'Dog')],
  ],
  drawPile: [wordCardId('flowers', 'Rose'), wordCardId('pets', 'Cat')],
} as const;

const flowers = categoryId('flowers');
const pets = categoryId('pets');

describe('completion rules', () => {
  it('reports no completed categories at the start', () => {
    const { state } = createFixture(SPEC);

    expect(isCategoryComplete(state, flowers)).toBe(false);
    expect(isLevelComplete(state)).toBe(false);
    expect(resolveGameStatus(state)).toBe(GAME_STATUS.PLAYING);
  });

  it('reports a completed category', () => {
    const { state } = createFixture(SPEC);
    const completed = { ...state, completedCategoryIds: [flowers] };

    expect(isCategoryComplete(completed, flowers)).toBe(true);
    expect(isLevelComplete(completed)).toBe(false);
    expect(resolveGameStatus(completed)).toBe(GAME_STATUS.PLAYING);
  });

  it('reports level completion only when every category is complete', () => {
    const { state } = createFixture(SPEC);
    const completed = { ...state, completedCategoryIds: [flowers, pets] };

    expect(isLevelComplete(completed)).toBe(true);
    expect(resolveGameStatus(completed)).toBe(GAME_STATUS.LEVEL_COMPLETED);
  });

  it('reports out of moves when the budget reaches zero', () => {
    const { state } = createFixture(SPEC);

    expect(resolveGameStatus({ ...state, movesRemaining: 0 })).toBe(GAME_STATUS.OUT_OF_MOVES);
  });

  it('gives level completion precedence over out of moves', () => {
    const { state } = createFixture(SPEC);
    const completed = {
      ...state,
      completedCategoryIds: [flowers, pets],
      movesRemaining: 0,
    };

    expect(resolveGameStatus(completed)).toBe(GAME_STATUS.LEVEL_COMPLETED);
  });
});
