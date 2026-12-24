import type { GameState } from '@/domain/models/game-state';
import { selectGameViewModel, selectTravelCard } from '@/presentation/selectors/game-view-model';
import { cardId, categoryCardId, createFixture, wordCardId } from '@tests/support/fixtures/engine';

const CATEGORY = cardId(categoryCardId('a'));
const WORDS = Array.from({ length: 9 }, (_, index) => `W${index}`);
const WORD_IDS = WORDS.map((word) => cardId(wordCardId('a', word)));

function fixture() {
  return createFixture({
    categories: [{ id: 'a', name: 'A', words: WORDS }],
    tableau: [[...WORD_IDS.slice(0, 8), CATEGORY]],
    drawPile: [WORD_IDS[8]],
  });
}

describe('selectTravelCard', () => {
  it('keeps the count a category shows in its slot', () => {
    const { state } = fixture();
    const active: GameState = {
      ...state,
      tableau: [WORD_IDS.slice(3, 8)],
      foundation: state.foundation.map((slot, index) =>
        index === 0
          ? { ...slot, categoryCardId: CATEGORY, assignedWordIds: WORD_IDS.slice(0, 3) }
          : slot,
      ),
    };

    expect(selectTravelCard(active, CATEGORY)?.wordCount).toEqual({ current: 3, total: 9 });
  });
});

describe('the count of a completing category (docs/game-rules.md §8.3)', () => {
  it.each([0, 5, 8])('is full within half of the shortest animation from %i words', (fromCount) => {
    const { state, level } = fixture();
    const view = selectGameViewModel(state, level, {
      completing: { id: 1, slotIndex: 0, categoryId: state.categories[0].id, fromCount },
    });

    const countUp = view.foundationSlots[0].completing?.countUp;
    const steps = WORDS.length - fromCount;
    expect((steps - 1) * (countUp?.stepMs ?? 60)).toBeLessThanOrEqual(150);
  });
});
