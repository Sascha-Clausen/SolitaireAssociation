import { initializeGameState } from '@/domain/services/game-initializer';
import { validateGameState } from '@/domain/services/game-state-validator';
import { deepFreeze } from '@tests/support/fixtures/deep-freeze';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';

describe('initializeGameState', () => {
  it('creates a playing state from a valid level definition', () => {
    const level = createValidLevel();
    const state = initializeGameState(level);

    expect(state.levelId).toBe(level.id);
    expect(state.status).toBe('PLAYING');
    expect(state.movesRemaining).toBe(level.moves);
    expect(state.categories).toEqual(level.categories);
    expect(state.tableau).toEqual(level.tableau);
    expect(state.drawPile).toEqual(level.drawPile);
    expect(state.wastePile).toEqual([]);
    expect(state.completedCategoryIds).toEqual([]);
    expect(state.removedCardIds).toEqual([]);
    expect(state.savedWordIds).toEqual({});
    expect(state.foundation).toHaveLength(level.foundationSlots);
    expect(state.foundation).toEqual([
      { categoryCardId: null, assignedWordIds: [] },
      { categoryCardId: null, assignedWordIds: [] },
    ]);
  });

  it('registers every card by its ID with its initial face state', () => {
    const level = createValidLevel();
    const state = initializeGameState(level);

    expect(Object.keys(state.cards).sort()).toEqual(level.cards.map((card) => card.id).sort());
    expect(state.cards[TEST_CARD_IDS.tulip]).toEqual(
      level.cards.find((card) => card.id === TEST_CARD_IDS.tulip),
    );
    expect(state.cards[TEST_CARD_IDS.categoryFlowers]).toEqual(
      level.cards.find((card) => card.id === TEST_CARD_IDS.categoryFlowers),
    );
  });

  it('produces a state that satisfies every game-state invariant', () => {
    const level = createValidLevel();
    const state = initializeGameState(level);

    const result = validateGameState(state, level);

    expect(result.ok).toBe(true);
  });

  it('does not share mutable arrays or card objects with the level definition', () => {
    const level = deepFreeze(createValidLevel());
    const state = initializeGameState(level);

    expect(state.categories).not.toBe(level.categories);
    expect(state.tableau).not.toBe(level.tableau);
    expect(state.tableau[0]).not.toBe(level.tableau[0]);
    expect(state.drawPile).not.toBe(level.drawPile);
    expect(state.cards[TEST_CARD_IDS.tulip]).not.toBe(
      level.cards.find((card) => card.id === TEST_CARD_IDS.tulip),
    );
    expect(state.foundation[0]).not.toBe(state.foundation[1]);
  });
});
