import { validateTableauDestination } from '@/domain/rules/tableau';
import {
  categoryCardId,
  cardId,
  categoryId,
  createFixture,
  setCardFaceUp,
  wordCardId,
} from '@tests/support/fixtures/engine';

const SPEC = {
  id: 'level-destination',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [categoryCardId('flowers'), wordCardId('flowers', 'Tulip')],
    [categoryCardId('pets'), wordCardId('pets', 'Dog')],
    [],
    [wordCardId('pets', 'Cat')],
  ],
  drawPile: [wordCardId('flowers', 'Rose')],
} as const;

const flowers = categoryId('flowers');
const pets = categoryId('pets');
const cat = cardId(wordCardId('pets', 'Cat'));

describe('tableau destinations', () => {
  it('allows an empty column', () => {
    const { state } = createFixture(SPEC);

    expect(validateTableauDestination(state, 2, flowers, 0)).toEqual({ ok: true });
  });

  it('allows a same-category top card', () => {
    const { state } = createFixture(SPEC);

    expect(validateTableauDestination(state, 0, flowers, 1)).toEqual({ ok: true });
    expect(validateTableauDestination(state, 1, pets, 0)).toEqual({ ok: true });
  });

  it('rejects a different category', () => {
    const { state } = createFixture(SPEC);

    expect(validateTableauDestination(state, 1, flowers, 0)).toEqual({
      ok: false,
      code: 'DESTINATION_CATEGORY_MISMATCH',
      message: 'The destination top card belongs to a different category.',
    });
  });

  it('rejects the source column', () => {
    const { state } = createFixture(SPEC);

    expect(validateTableauDestination(state, 0, flowers, 0)).toEqual({
      ok: false,
      code: 'SAME_COLUMN',
      message: 'A stack cannot be moved to its own column.',
    });
  });

  it('rejects a missing destination column', () => {
    const { state } = createFixture(SPEC);

    expect(validateTableauDestination(state, 9, flowers, 0)).toEqual({
      ok: false,
      code: 'COLUMN_NOT_FOUND',
      message: 'The destination column does not exist.',
    });
  });

  it('rejects a face-down destination top card', () => {
    const { state } = createFixture(SPEC);
    const invalid = setCardFaceUp(state, cat, false);

    expect(validateTableauDestination(invalid, 3, flowers, 0)).toEqual({
      ok: false,
      code: 'DESTINATION_TOP_FACE_DOWN',
      message: 'The destination top card is face-down.',
    });
  });

  it('rejects an unknown destination top card', () => {
    const { state } = createFixture(SPEC);
    const invalid = {
      ...state,
      tableau: state.tableau.map((column, index) =>
        index === 2 ? [cardId('word-unknown')] : column,
      ),
    };

    expect(validateTableauDestination(invalid, 2, flowers, 0)).toEqual({
      ok: false,
      code: 'CARD_UNKNOWN',
      message: 'The destination top card is not in the card registry.',
    });
  });

  it('rejects a face-up category card on top, even of its own category (a cap)', () => {
    const { state } = createFixture({
      ...SPEC,
      id: 'level-destination-cap',
      tableau: [[wordCardId('flowers', 'Tulip'), categoryCardId('flowers')], [], [], []],
      drawPile: [
        wordCardId('flowers', 'Rose'),
        categoryCardId('pets'),
        wordCardId('pets', 'Dog'),
        wordCardId('pets', 'Cat'),
      ],
    });

    expect(validateTableauDestination(state, 0, flowers, null)).toEqual({
      ok: false,
      code: 'DESTINATION_TOP_IS_CATEGORY',
      message: 'Words join a category only in a foundation slot.',
    });
  });
});
