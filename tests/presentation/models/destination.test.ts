import { destinationAction } from '@/presentation/models/destination';
import { cardId, categoryCardId, createFixture, wordCardId } from '@tests/support/fixtures/engine';

function createDestinationFixture() {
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

describe('destinationAction', () => {
  it('maps a waste selection onto a tableau column', () => {
    const { state } = createDestinationFixture();
    const id = cardId(wordCardId('trees', 'Pine'));

    expect(
      destinationAction(state, { kind: 'waste', cardId: id }, { kind: 'tableau', columnIndex: 2 }),
    ).toEqual({ type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 2 });
  });

  it('maps a tableau selection onto another column', () => {
    const { state } = createDestinationFixture();
    const id = cardId(wordCardId('flowers', 'Tulip'));

    expect(
      destinationAction(
        state,
        { kind: 'tableau', cardId: id, columnIndex: 1 },
        { kind: 'tableau', columnIndex: 2 },
      ),
    ).toEqual({
      type: 'MOVE_TABLEAU_STACK',
      fromColumnIndex: 1,
      cardId: id,
      toColumnIndex: 2,
    });
  });

  it('returns null for a tableau selection onto its own column', () => {
    const { state } = createDestinationFixture();
    const id = cardId(wordCardId('flowers', 'Tulip'));

    expect(
      destinationAction(
        state,
        { kind: 'tableau', cardId: id, columnIndex: 1 },
        { kind: 'tableau', columnIndex: 1 },
      ),
    ).toBeNull();
  });

  it('maps a category card onto a foundation slot', () => {
    const { state } = createDestinationFixture();
    const id = cardId(categoryCardId('trees'));

    expect(
      destinationAction(
        state,
        { kind: 'tableau', cardId: id, columnIndex: 2 },
        { kind: 'foundation', slotIndex: 0 },
      ),
    ).toEqual({ type: 'ACTIVATE_CATEGORY', cardId: id, slotIndex: 0 });
  });

  it('maps a word card onto a foundation slot', () => {
    const { state } = createDestinationFixture();
    const id = cardId(wordCardId('flowers', 'Tulip'));

    expect(
      destinationAction(
        state,
        { kind: 'tableau', cardId: id, columnIndex: 1 },
        { kind: 'foundation', slotIndex: 0 },
      ),
    ).toEqual({ type: 'ASSIGN_WORD', cardId: id, slotIndex: 0 });
  });

  it('returns null for an unknown card on a foundation slot', () => {
    const { state } = createDestinationFixture();

    expect(
      destinationAction(
        state,
        { kind: 'waste', cardId: cardId('word-unknown-card') },
        { kind: 'foundation', slotIndex: 0 },
      ),
    ).toBeNull();
  });
});
