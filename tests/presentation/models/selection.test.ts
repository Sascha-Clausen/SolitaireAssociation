import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { locateSelection } from '@/presentation/models/selection';
import { cardId, categoryCardId, createFixture, wordCardId } from '@tests/support/fixtures/engine';

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Fixture action was rejected: ${validation.rejection.message}`);
  }

  return gameReducer(state, validation.action).state;
}

function createSelectionFixture() {
  return createFixture({
    categories: [
      { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
      { id: 'trees', name: 'Trees', words: ['Oak', 'Pine'] },
    ],
    tableau: [
      [wordCardId('flowers', 'Rose'), categoryCardId('flowers')],
      [wordCardId('flowers', 'Tulip')],
      [categoryCardId('trees')],
    ],
    drawPile: [wordCardId('trees', 'Oak'), wordCardId('trees', 'Pine')],
  });
}

describe('locateSelection', () => {
  it('locates a tableau card with its column', () => {
    const { state } = createSelectionFixture();

    expect(locateSelection(state, cardId(categoryCardId('flowers')))).toEqual({
      kind: 'tableau',
      cardId: cardId(categoryCardId('flowers')),
      columnIndex: 0,
    });
  });

  it('locates the top waste card', () => {
    const { state } = createSelectionFixture();
    const drawn = apply(state, { type: 'DRAW_CARD' });
    const top = drawn.wastePile[drawn.wastePile.length - 1];

    expect(locateSelection(drawn, top)).toEqual({ kind: 'waste', cardId: top });
  });

  it('does not select an older waste card', () => {
    const { state } = createSelectionFixture();
    const once = apply(state, { type: 'DRAW_CARD' });
    const first = once.wastePile[0];
    const twice = apply(once, { type: 'DRAW_CARD' });

    expect(locateSelection(twice, first)).toBeNull();
  });

  it('returns null for a card outside the play area', () => {
    const { state } = createSelectionFixture();
    const activated = apply(state, {
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId(categoryCardId('trees')),
      slotIndex: 0,
    });

    expect(locateSelection(activated, cardId(categoryCardId('trees')))).toBeNull();
    expect(locateSelection(state, cardId('word-unknown-card'))).toBeNull();
  });
});
