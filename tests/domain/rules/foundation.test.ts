import {
  findFreeFoundationSlot,
  getActiveCategoryId,
  isFoundationSlotEmpty,
} from '@/domain/rules/foundation';
import {
  categoryCardId,
  cardId,
  categoryId,
  createFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';

const SPEC = {
  id: 'level-foundation',
  moves: 20,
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

const categoryFlowers = cardId(categoryCardId('flowers'));
const categoryPets = cardId(categoryCardId('pets'));
const flowers = categoryId('flowers');

describe('foundation rules', () => {
  it('reports an empty slot', () => {
    const { state } = createFixture(SPEC);

    expect(isFoundationSlotEmpty(state.foundation[0])).toBe(true);
    expect(getActiveCategoryId(state, 0)).toBeNull();
  });

  it('reads the active category from a slot', () => {
    const { state } = createFixture(SPEC);
    const withCategory = {
      ...state,
      foundation: [
        { categoryCardId: categoryFlowers, assignedWordIds: [] },
        { categoryCardId: null, assignedWordIds: [] },
      ],
    };

    expect(isFoundationSlotEmpty(withCategory.foundation[0])).toBe(false);
    expect(getActiveCategoryId(withCategory, 0)).toBe(flowers);
  });

  it('returns null when the slot points at a missing or non-category card', () => {
    const { state } = createFixture(SPEC);
    const missingCard = {
      ...state,
      foundation: [
        { categoryCardId: cardId('category-missing'), assignedWordIds: [] },
        { categoryCardId: null, assignedWordIds: [] },
      ],
    };
    const wordAsCategory = {
      ...state,
      foundation: [
        { categoryCardId: cardId(wordCardId('flowers', 'Tulip')), assignedWordIds: [] },
        { categoryCardId: null, assignedWordIds: [] },
      ],
    };

    expect(getActiveCategoryId(missingCard, 0)).toBeNull();
    expect(getActiveCategoryId(wordAsCategory, 0)).toBeNull();
  });

  it('finds the first free foundation slot', () => {
    const { state } = createFixture(SPEC);
    const oneOccupied = {
      ...state,
      foundation: [
        { categoryCardId: categoryFlowers, assignedWordIds: [] },
        { categoryCardId: null, assignedWordIds: [] },
      ],
    };
    const bothOccupied = {
      ...state,
      foundation: [
        { categoryCardId: categoryFlowers, assignedWordIds: [] },
        { categoryCardId: categoryPets, assignedWordIds: [] },
      ],
    };

    expect(findFreeFoundationSlot(state)).toBe(0);
    expect(findFreeFoundationSlot(oneOccupied)).toBe(1);
    expect(findFreeFoundationSlot(bothOccupied)).toBeNull();
  });
});
