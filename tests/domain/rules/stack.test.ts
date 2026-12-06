import { getMovableTableauStack } from '@/domain/rules/stack';
import {
  categoryCardId,
  cardId,
  createFixture,
  setCardFaceUp,
  wordCardId,
} from '@tests/support/fixtures/engine';

const SPEC = {
  id: 'level-stack',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
    { id: 'colors', name: 'Colors', words: ['Red'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Rose'), wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog'), wordCardId('colors', 'Red')],
    [categoryCardId('pets'), categoryCardId('colors')],
  ],
  drawPile: [wordCardId('pets', 'Cat')],
  faceUp: {
    [wordCardId('flowers', 'Tulip')]: true,
    [wordCardId('pets', 'Dog')]: true,
    [wordCardId('colors', 'Red')]: true,
  },
} as const;

const rose = cardId(wordCardId('flowers', 'Rose'));
const tulip = cardId(wordCardId('flowers', 'Tulip'));
const categoryFlowers = cardId(categoryCardId('flowers'));
const dog = cardId(wordCardId('pets', 'Dog'));
const red = cardId(wordCardId('colors', 'Red'));

describe('movable tableau stacks', () => {
  it('builds a stack from any face-up card including every card above it', () => {
    const { state } = createFixture(SPEC);

    expect(getMovableTableauStack(state, 0, tulip)).toEqual({
      ok: true,
      cardIndex: 1,
      stack: [tulip, categoryFlowers],
    });
  });

  it('treats a top card as a one-card stack', () => {
    const { state } = createFixture(SPEC);

    expect(getMovableTableauStack(state, 1, red)).toEqual({
      ok: true,
      cardIndex: 1,
      stack: [red],
    });
  });

  it('a category card on top of a face-up word of its category carries that word too', () => {
    const { state } = createFixture(SPEC);

    expect(getMovableTableauStack(state, 0, categoryFlowers)).toEqual({
      ok: true,
      cardIndex: 1,
      stack: [tulip, categoryFlowers],
    });
  });

  it('rejects a face-down card', () => {
    const { state } = createFixture(SPEC);

    expect(getMovableTableauStack(state, 0, rose)).toEqual({
      ok: false,
      code: 'CARD_NOT_FACE_UP',
      message: 'The selected card is face-down.',
    });
  });

  it('rejects a stack that mixes categories', () => {
    const { state } = createFixture(SPEC);

    expect(getMovableTableauStack(state, 1, dog)).toEqual({
      ok: false,
      code: 'STACK_MIXED_CATEGORIES',
      message: 'Every card in a stack must belong to the same category.',
    });
  });

  it('rejects a card that is not in the column', () => {
    const { state } = createFixture(SPEC);

    expect(getMovableTableauStack(state, 0, dog)).toEqual({
      ok: false,
      code: 'CARD_NOT_IN_COLUMN',
      message: 'The selected card is not in that column.',
    });
  });

  it('rejects a missing column', () => {
    const { state } = createFixture(SPEC);

    expect(getMovableTableauStack(state, 9, tulip)).toEqual({
      ok: false,
      code: 'CARD_NOT_IN_COLUMN',
      message: 'The selected card is not in that column.',
    });
  });

  it('rejects an unknown card', () => {
    const { state } = createFixture(SPEC);

    expect(getMovableTableauStack(state, 0, cardId('word-unknown'))).toEqual({
      ok: false,
      code: 'CARD_UNKNOWN',
      message: 'The selected card is not in the card registry.',
    });
  });

  it('rejects a face-down card above the selected card', () => {
    const { state } = createFixture(SPEC);
    const invalid = setCardFaceUp(state, categoryFlowers, false);

    expect(getMovableTableauStack(invalid, 0, tulip)).toEqual({
      ok: false,
      code: 'STACK_HAS_FACE_DOWN_CARD',
      message: 'Every card above the selected card must be face-up.',
    });
  });

  it('rejects an unknown card above the selected card', () => {
    const { state } = createFixture(SPEC);
    const invalid = {
      ...state,
      tableau: state.tableau.map((column, index) =>
        index === 0 ? [...column.slice(0, 2), cardId('word-unknown')] : column,
      ),
    };

    expect(getMovableTableauStack(invalid, 0, tulip)).toEqual({
      ok: false,
      code: 'CARD_UNKNOWN',
      message: 'The selected card is not in the card registry.',
    });
  });
});
