import {
  findActiveCardLocation,
  getAccessibleCardSource,
  getTopWasteCardId,
} from '@/domain/rules/accessibility';
import {
  categoryCardId,
  cardId,
  createFixture,
  setCardFaceUp,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { withSavedWords } from '@tests/support/fixtures/saved-words';

const SPEC = {
  id: 'level-access',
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
  ],
  drawPile: [wordCardId('flowers', 'Rose'), wordCardId('pets', 'Cat')],
} as const;

const tulip = cardId(wordCardId('flowers', 'Tulip'));
const categoryFlowers = cardId(categoryCardId('flowers'));
const rose = cardId(wordCardId('flowers', 'Rose'));
const dog = cardId(wordCardId('pets', 'Dog'));

describe('accessibility rules', () => {
  it('finds a card in the tableau with its column and index', () => {
    const { state } = createFixture(SPEC);

    expect(findActiveCardLocation(state, tulip)).toEqual({
      kind: 'tableau',
      columnIndex: 0,
      cardIndex: 1,
    });
    expect(findActiveCardLocation(state, categoryFlowers)).toEqual({
      kind: 'tableau',
      columnIndex: 0,
      cardIndex: 0,
    });
  });

  it('finds a card in the draw pile', () => {
    const { state } = createFixture(SPEC);

    expect(findActiveCardLocation(state, rose)).toEqual({ kind: 'drawPile', index: 0 });
  });

  it('returns null for unknown and removed cards', () => {
    const { state } = createFixture(SPEC);
    const withoutRose = {
      ...state,
      drawPile: state.drawPile.filter((id) => id !== rose),
      removedCardIds: [rose],
    };

    expect(findActiveCardLocation(state, cardId('word-unknown'))).toBeNull();
    expect(findActiveCardLocation(withoutRose, rose)).toBeNull();
  });

  it('finds a card in the waste pile and in the foundation', () => {
    const { state } = createFixture(SPEC);
    const withWaste = {
      ...state,
      drawPile: state.drawPile.filter((id) => id !== rose),
      wastePile: [rose],
    };
    const withFoundation = {
      ...state,
      tableau: state.tableau.map((column) =>
        column.filter((id) => id !== categoryFlowers && id !== tulip),
      ),
      foundation: [
        { categoryCardId: categoryFlowers, assignedWordIds: [tulip] },
        { categoryCardId: null, assignedWordIds: [] },
      ],
    };

    expect(findActiveCardLocation(withWaste, rose)).toEqual({ kind: 'wastePile', index: 0 });
    expect(findActiveCardLocation(withFoundation, categoryFlowers)).toEqual({
      kind: 'foundation',
      slotIndex: 0,
      role: 'category',
    });
    expect(findActiveCardLocation(withFoundation, tulip)).toEqual({
      kind: 'foundation',
      slotIndex: 0,
      role: 'word',
      wordIndex: 0,
    });
  });

  it('reads the top card of the waste pile', () => {
    const { state } = createFixture(SPEC);

    expect(getTopWasteCardId(state)).toBeNull();
    expect(getTopWasteCardId({ ...state, wastePile: [rose, dog] })).toBe(dog);
  });

  it('returns the source of an accessible card', () => {
    const { state } = createFixture(SPEC);
    const withWaste = {
      ...state,
      drawPile: state.drawPile.filter((id) => id !== rose),
      wastePile: [rose],
    };

    expect(getAccessibleCardSource(state, tulip)).toEqual({
      kind: 'tableau',
      columnIndex: 0,
      cardIndex: 1,
    });
    expect(getAccessibleCardSource(state, categoryFlowers)).toBeNull();
    expect(getAccessibleCardSource(state, rose)).toBeNull();
    expect(getAccessibleCardSource(withWaste, rose)).toEqual({ kind: 'wastePile' });
  });

  it('does not expose a buried waste card', () => {
    const { state } = createFixture(SPEC);
    const withWaste = setCardFaceUp(
      {
        ...state,
        drawPile: [],
        wastePile: [rose, dog],
        tableau: state.tableau.map((column) => column.filter((id) => id !== dog)),
      },
      cardId(categoryCardId('pets')),
      true,
    );

    expect(getAccessibleCardSource(withWaste, rose)).toBeNull();
    expect(getAccessibleCardSource(withWaste, dog)).toEqual({ kind: 'wastePile' });
  });

  it('finds a saved word with its category card, once, and never as accessible', () => {
    const state = withSavedWords(createFixture(SPEC).state, categoryFlowers, [rose]);

    expect(findActiveCardLocation(state, rose)).toEqual({
      kind: 'saved',
      categoryCardId: categoryFlowers,
      wordIndex: 0,
    });
    expect(getAccessibleCardSource(state, rose)).toBeNull();
  });
});
