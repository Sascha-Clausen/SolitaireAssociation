import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';
import { cardId, categoryCardId, createFixture, wordCardId } from '@tests/support/fixtures/engine';

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Fixture action was rejected: ${validation.rejection.message}`);
  }

  return gameReducer(state, validation.action).state;
}

function createDragFixture(rosFaceUp: boolean) {
  return createFixture({
    categories: [
      { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
      { id: 'trees', name: 'Trees', words: ['Oak'] },
    ],
    tableau: [
      [wordCardId('flowers', 'Rose'), categoryCardId('flowers')],
      [wordCardId('flowers', 'Tulip')],
      [],
    ],
    drawPile: [wordCardId('trees', 'Oak'), categoryCardId('trees')],
    faceUp: { [wordCardId('flowers', 'Rose')]: rosFaceUp },
  });
}

const rose = cardId(wordCardId('flowers', 'Rose'));
const flowersCategory = cardId(categoryCardId('flowers'));
const tulip = cardId(wordCardId('flowers', 'Tulip'));

describe('selectGameViewModel drag fields', () => {
  it('marks a face-up top tableau card draggable with itself as the stack', () => {
    const { level, state } = createDragFixture(true);

    const columns = selectGameViewModel(state, level).tableauColumns;

    expect(columns[1].cards[0].draggable).toBe(true);
    expect(columns[1].cards[0].dragStackCardIds).toEqual([tulip]);
  });

  it('gives every card of a same-category run the whole run to drag', () => {
    const { level, state } = createDragFixture(true);

    const columns = selectGameViewModel(state, level).tableauColumns;

    expect(columns[0].cards[0].draggable).toBe(true);
    expect(columns[0].cards[0].dragStackCardIds).toEqual([rose, flowersCategory]);
    expect(columns[0].cards[1].draggable).toBe(true);
    expect(columns[0].cards[1].dragStackCardIds).toEqual([rose, flowersCategory]);
  });

  it('does not mark a face-down card draggable', () => {
    const { level, state } = createDragFixture(false);

    const card = selectGameViewModel(state, level).tableauColumns[0].cards[0];

    expect(card.faceUp).toBe(false);
    expect(card.draggable).toBe(false);
    expect(card.dragStackCardIds).toEqual([]);
  });

  it('marks only the waste top card draggable', () => {
    const { level, state } = createDragFixture(true);
    const drawn = apply(apply(state, { type: 'DRAW_CARD' }), { type: 'DRAW_CARD' });

    const waste = selectGameViewModel(drawn, level).wastePile.cards;

    expect(waste).toHaveLength(2);
    expect(waste[0].draggable).toBe(false);
    expect(waste[0].dragStackCardIds).toEqual([]);
    expect(waste[1].draggable).toBe(true);
    expect(waste[1].dragStackCardIds).toEqual([waste[1].id]);
  });

  it('marks nothing draggable when the game is not playing', () => {
    const { level, state } = createDragFixture(true);
    const outOfMoves: GameState = { ...state, status: GAME_STATUS.OUT_OF_MOVES, movesRemaining: 0 };

    const columns = selectGameViewModel(outOfMoves, level).tableauColumns;

    expect(columns.flatMap((column) => column.cards).some((card) => card.draggable)).toBe(false);
    expect(columns[1].cards[0].dragStackCardIds).toEqual([]);
  });
});
