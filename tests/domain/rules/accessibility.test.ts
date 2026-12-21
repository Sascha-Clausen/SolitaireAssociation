import {
  collectActiveCardIds,
  findActiveCardLocation,
  getAccessibleCardSource,
  getTopTableauCardId,
  getTopWasteCardId,
  isAccessibleSingleCard,
} from '@/domain/rules/accessibility';
import {
  categoryCardId,
  cardId,
  createFixture,
  createLevelFromSpec,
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

  it('reads the top card of a tableau column', () => {
    const { state } = createFixture(SPEC);

    expect(getTopTableauCardId(state, 0)).toBe(tulip);
    expect(getTopTableauCardId(state, 1)).toBe(dog);
    expect(getTopTableauCardId(state, 2)).toBeNull();
    expect(getTopTableauCardId(state, 9)).toBeNull();
  });

  it('reads the top card of the waste pile', () => {
    const { state } = createFixture(SPEC);

    expect(getTopWasteCardId(state)).toBeNull();
    expect(getTopWasteCardId({ ...state, wastePile: [rose, dog] })).toBe(dog);
  });

  it('allows only column tops and the waste top for single-card operations', () => {
    const { state } = createFixture(SPEC);
    const withWaste = {
      ...state,
      drawPile: state.drawPile.filter((id) => id !== rose),
      wastePile: [rose],
    };

    expect(isAccessibleSingleCard(state, tulip)).toBe(true);
    expect(isAccessibleSingleCard(state, dog)).toBe(true);
    expect(isAccessibleSingleCard(state, categoryFlowers)).toBe(false);
    expect(isAccessibleSingleCard(state, rose)).toBe(false);
    expect(isAccessibleSingleCard(withWaste, rose)).toBe(true);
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
    expect(isAccessibleSingleCard(withWaste, rose)).toBe(false);
    expect(getAccessibleCardSource(withWaste, dog)).toEqual({ kind: 'wastePile' });
  });

  it('collects every active card exactly once', () => {
    const level = createLevelFromSpec(SPEC);
    const { state } = createFixture(SPEC);
    const active = collectActiveCardIds(state);

    expect(active).toHaveLength(level.cards.length);
    expect(new Set(active).size).toBe(level.cards.length);
  });

  it('finds a saved word with its category card, once, and never as accessible', () => {
    const state = withSavedWords(createFixture(SPEC).state, categoryFlowers, [rose]);

    expect(findActiveCardLocation(state, rose)).toEqual({
      kind: 'saved',
      categoryCardId: categoryFlowers,
      wordIndex: 0,
    });
    expect(collectActiveCardIds(state).filter((id) => id === rose)).toHaveLength(1);
    expect(getAccessibleCardSource(state, rose)).toBeNull();
  });
});
