import type { LevelDefinition } from '@/domain/models/level-definition';
import {
  validateGameState,
  type GameStateValidationResult,
} from '@/domain/services/game-state-validator';
import {
  createRawGameState,
  findFoundationSlot,
  findStateCard,
  removeCardFromPiles,
  removeCardFromTableau,
  type RawFoundationSlot,
  type RawGameState,
} from '@tests/support/fixtures/game-states';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';

function setup(): { level: LevelDefinition; state: RawGameState } {
  const level = createValidLevel();
  return { level, state: createRawGameState(level) };
}

function expectIssue(
  level: LevelDefinition,
  state: unknown,
  code: string,
  path?: string,
): GameStateValidationResult {
  const result = validateGameState(state, level);

  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining(path === undefined ? { code } : { code, path }),
      ]),
    );
  }

  return result;
}

function activateCategory(state: RawGameState, cardId: string, slotIndex = 0): void {
  removeCardFromTableau(state, cardId);
  removeCardFromPiles(state, cardId);
  findStateCard(state, cardId).faceUp = true;
  findFoundationSlot(state, slotIndex).categoryCardId = cardId;
}

function assignWord(state: RawGameState, cardId: string, slotIndex = 0): void {
  removeCardFromTableau(state, cardId);
  removeCardFromPiles(state, cardId);
  findStateCard(state, cardId).faceUp = true;
  findFoundationSlot(state, slotIndex).assignedWordIds.push(cardId);
}

function completeAllCategories(state: RawGameState): void {
  state.tableau = state.tableau.map(() => []);
  state.drawPile = [];
  state.wastePile = [];
  state.foundation = state.foundation.map(() => ({
    categoryCardId: null,
    assignedWordIds: [],
  }));
  state.completedCategoryIds = ['flowers', 'pets'];
  state.removedCardIds = Object.keys(state.cards);
  state.movesRemaining = 0;
  state.status = 'LEVEL_COMPLETED';
}

describe('validateGameState', () => {
  it('accepts a fresh game state and returns the typed state', () => {
    const { level, state } = setup();

    const result = validateGameState(state, level);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.levelId).toBe(level.id);
      expect(result.state.movesRemaining).toBe(level.moves);
    }
  });

  it.each([null, undefined, [], 'state', 42])('rejects non-object input %p', (input) => {
    const { level } = setup();

    expectIssue(level, input, 'GAME_STATE_NOT_OBJECT');
  });

  it('rejects an empty level ID', () => {
    const { level, state } = setup();
    state.levelId = '';

    expectIssue(level, state, 'STATE_LEVEL_ID_INVALID', 'levelId');
  });

  it('rejects a state for a different level', () => {
    const { level, state } = setup();
    state.levelId = 'level-other';

    expectIssue(level, state, 'LEVEL_MISMATCH', 'levelId');
  });

  it('rejects an invalid status', () => {
    const { level, state } = setup();
    state.status = 'DONE';

    expectIssue(level, state, 'GAME_STATUS_INVALID', 'status');
  });

  it.each([-1, 1.5, '5', null])('rejects an invalid move count %p', (movesRemaining) => {
    const { level, state } = setup();
    state.movesRemaining = movesRemaining;

    expectIssue(level, state, 'MOVES_REMAINING_INVALID', 'movesRemaining');
  });

  it.each([
    ['categories', 'STATE_CATEGORIES_INVALID'],
    ['cards', 'STATE_CARDS_INVALID'],
    ['tableau', 'STATE_TABLEAU_INVALID'],
    ['drawPile', 'STATE_DRAW_PILE_INVALID'],
    ['wastePile', 'STATE_WASTE_PILE_INVALID'],
    ['foundation', 'STATE_FOUNDATION_INVALID'],
    ['completedCategoryIds', 'STATE_COMPLETED_CATEGORIES_INVALID'],
    ['removedCardIds', 'STATE_REMOVED_CARDS_INVALID'],
  ])('rejects a non-array/non-object %s', (field, code) => {
    const { level, state } = setup();
    (state as unknown as Record<string, unknown>)[field] = 'not-a-collection';

    expectIssue(level, state, code, field);
  });

  describe('level agreement', () => {
    it('rejects category definitions that differ from the level', () => {
      const { level, state } = setup();
      state.categories[0].requiredCount = 3;

      expectIssue(level, state, 'CATEGORIES_MISMATCH', 'categories');
    });

    it('rejects card definitions that differ from the level', () => {
      const { level, state } = setup();
      findStateCard(state, TEST_CARD_IDS.tulip).text = 'Daisy';

      expectIssue(level, state, 'CARDS_MISMATCH', 'cards');
    });

    it('rejects a card registry key that does not match the card ID', () => {
      const { level, state } = setup();
      state.cards['wrong-key'] = state.cards[TEST_CARD_IDS.tulip];

      expectIssue(level, state, 'CARD_REGISTRY_KEY_MISMATCH');
    });

    it('rejects a card with an invalid type in the registry', () => {
      const { level, state } = setup();
      state.cards[TEST_CARD_IDS.tulip].type = 'joker';

      expectIssue(level, state, 'CARD_TYPE_INVALID');
    });

    it('rejects a card without a boolean face state', () => {
      const { level, state } = setup();
      state.cards[TEST_CARD_IDS.tulip].faceUp = undefined;

      expectIssue(level, state, 'STATE_CARDS_INVALID');
    });

    it('rejects a card that references a missing category', () => {
      const { level, state } = setup();
      findStateCard(state, TEST_CARD_IDS.tulip).categoryId = 'sports';

      expectIssue(level, state, 'CARD_CATEGORY_UNKNOWN');
    });

    it('rejects a tableau with the wrong number of columns', () => {
      const { level, state } = setup();
      state.tableau.push([]);

      expectIssue(level, state, 'TABLEAU_LENGTH_INVALID', 'tableau');
    });

    it('rejects a foundation with the wrong number of slots', () => {
      const { level, state } = setup();
      state.foundation.push({ categoryCardId: null, assignedWordIds: [] });

      expectIssue(level, state, 'FOUNDATION_LENGTH_INVALID', 'foundation');
    });
  });

  describe('card locations', () => {
    it('rejects an unknown card in an active location', () => {
      const { level, state } = setup();
      state.tableau[0].push('missing-card');

      expectIssue(level, state, 'CARD_UNKNOWN', 'tableau[0][2]');
    });

    it('rejects a card in more than one active location', () => {
      const { level, state } = setup();
      state.drawPile.push(TEST_CARD_IDS.tulip);

      expectIssue(level, state, 'CARD_LOCATION_DUPLICATE', 'drawPile[2]');
    });

    it('rejects a registered card with no active location and no removal', () => {
      const { level, state } = setup();
      removeCardFromTableau(state, TEST_CARD_IDS.cat);

      expectIssue(level, state, 'CARD_LOCATION_MISSING', `cards.${TEST_CARD_IDS.cat}`);
    });

    it('rejects a removed card that is still active', () => {
      const { level, state } = setup();
      state.removedCardIds.push(TEST_CARD_IDS.tulip);

      expectIssue(level, state, 'CARD_REMOVED_AND_ACTIVE', `cards.${TEST_CARD_IDS.tulip}`);
    });

    it('rejects an unknown removed card', () => {
      const { level, state } = setup();
      state.removedCardIds.push('missing-card');

      expectIssue(level, state, 'REMOVED_CARD_UNKNOWN');
    });

    it('rejects a duplicate removed card', () => {
      const { level, state } = setup();
      state.removedCardIds.push(TEST_CARD_IDS.tulip, TEST_CARD_IDS.tulip);

      expectIssue(level, state, 'REMOVED_CARD_DUPLICATE');
    });
  });

  describe('completed categories', () => {
    it('rejects an unknown completed category', () => {
      const { level, state } = setup();
      state.completedCategoryIds.push('sports');

      expectIssue(level, state, 'COMPLETED_CATEGORY_UNKNOWN');
    });

    it('rejects a duplicate completed category', () => {
      const { level, state } = setup();
      state.completedCategoryIds.push('flowers', 'flowers');

      expectIssue(level, state, 'COMPLETED_CATEGORY_DUPLICATE');
    });

    it('rejects a completed category that still has active cards', () => {
      const { level, state } = setup();
      state.completedCategoryIds.push('flowers');

      expectIssue(level, state, 'COMPLETED_CATEGORY_HAS_ACTIVE_CARDS');
    });

    it('accepts a completed category whose cards are removed and whose slot is clear', () => {
      const { level, state } = setup();
      removeCardFromTableau(state, TEST_CARD_IDS.categoryFlowers);
      removeCardFromTableau(state, TEST_CARD_IDS.tulip);
      removeCardFromPiles(state, TEST_CARD_IDS.rose);
      state.removedCardIds = [
        TEST_CARD_IDS.categoryFlowers,
        TEST_CARD_IDS.tulip,
        TEST_CARD_IDS.rose,
      ];
      state.completedCategoryIds = ['flowers'];

      expect(validateGameState(state, level).ok).toBe(true);
    });
  });

  describe('foundation', () => {
    it('accepts an active category with a correct assigned word', () => {
      const { level, state } = setup();
      activateCategory(state, TEST_CARD_IDS.categoryFlowers);
      assignWord(state, TEST_CARD_IDS.tulip);

      expect(validateGameState(state, level).ok).toBe(true);
    });

    it('rejects a word card used as the active category card', () => {
      const { level, state } = setup();
      findFoundationSlot(state, 0).categoryCardId = TEST_CARD_IDS.tulip;

      expectIssue(level, state, 'FOUNDATION_CATEGORY_CARD_INVALID');
    });

    it('rejects a category card assigned as a word', () => {
      const { level, state } = setup();
      activateCategory(state, TEST_CARD_IDS.categoryFlowers);
      findFoundationSlot(state, 0).assignedWordIds.push(TEST_CARD_IDS.categoryPets);

      expectIssue(level, state, 'FOUNDATION_WORD_INVALID');
    });

    it('rejects a word assigned to the wrong category', () => {
      const { level, state } = setup();
      activateCategory(state, TEST_CARD_IDS.categoryFlowers);
      assignWord(state, TEST_CARD_IDS.cat);

      expectIssue(level, state, 'FOUNDATION_WORD_CATEGORY_MISMATCH');
    });

    it('rejects assigned words without an active category card', () => {
      const { level, state } = setup();
      findFoundationSlot(state, 0).assignedWordIds.push(TEST_CARD_IDS.tulip);

      expectIssue(level, state, 'FOUNDATION_WORD_WITHOUT_CATEGORY');
    });

    it('rejects more assigned words than the category requires', () => {
      const { level, state } = setup();
      activateCategory(state, TEST_CARD_IDS.categoryFlowers);
      assignWord(state, TEST_CARD_IDS.tulip);
      assignWord(state, TEST_CARD_IDS.rose);
      findFoundationSlot(state, 0).assignedWordIds.push(TEST_CARD_IDS.tulip);

      expectIssue(level, state, 'FOUNDATION_TOO_MANY_WORDS');
    });

    it('rejects a face-down foundation card', () => {
      const { level, state } = setup();
      removeCardFromTableau(state, TEST_CARD_IDS.categoryFlowers);
      findFoundationSlot(state, 0).categoryCardId = TEST_CARD_IDS.categoryFlowers;

      expectIssue(level, state, 'FOUNDATION_CARD_FACE_DOWN');
    });

    it('rejects a foundation slot that is not an object', () => {
      const { level, state } = setup();
      state.foundation[0] = null as unknown as RawFoundationSlot;

      expectIssue(level, state, 'FOUNDATION_SLOT_INVALID', 'foundation[0]');
    });

    it('rejects an invalid foundation category card ID', () => {
      const { level, state } = setup();
      findFoundationSlot(state, 0).categoryCardId = 42;

      expectIssue(level, state, 'CARD_ID_INVALID', 'foundation[0].categoryCardId');
    });
  });

  describe('face state', () => {
    it('rejects a face-down waste card', () => {
      const { level, state } = setup();
      removeCardFromPiles(state, TEST_CARD_IDS.rose);
      state.wastePile.push(TEST_CARD_IDS.rose);

      expectIssue(level, state, 'WASTE_CARD_FACE_DOWN', 'wastePile[0]');
    });

    it('rejects a face-up draw pile card', () => {
      const { level, state } = setup();
      findStateCard(state, TEST_CARD_IDS.rose).faceUp = true;

      expectIssue(level, state, 'DRAW_PILE_CARD_FACE_UP', 'drawPile[0]');
    });

    it('rejects a face-down top tableau card', () => {
      const { level, state } = setup();
      findStateCard(state, TEST_CARD_IDS.categoryPets).faceUp = false;

      expectIssue(level, state, 'TABLEAU_TOP_CARD_FACE_DOWN');
    });

    it('rejects a face-up card below a face-down card', () => {
      const { level, state } = setup();
      findStateCard(state, TEST_CARD_IDS.categoryFlowers).faceUp = true;
      findStateCard(state, TEST_CARD_IDS.tulip).faceUp = false;

      expectIssue(level, state, 'TABLEAU_FACE_UP_BELOW_FACE_DOWN');
    });

    it('rejects a face-up category card that is not the top of its column', () => {
      const { level, state } = setup();
      findStateCard(state, TEST_CARD_IDS.categoryFlowers).faceUp = true;

      expectIssue(level, state, 'TABLEAU_CATEGORY_NOT_TOP', 'tableau[0][0]');
    });
  });

  describe('status', () => {
    it('rejects PLAYING when the move budget is exhausted', () => {
      const { level, state } = setup();
      state.movesRemaining = 0;

      expectIssue(level, state, 'STATUS_INCONSISTENT', 'status');
    });

    it('rejects OUT_OF_MOVES while moves remain', () => {
      const { level, state } = setup();
      state.status = 'OUT_OF_MOVES';

      expectIssue(level, state, 'STATUS_INCONSISTENT', 'status');
    });

    it('accepts OUT_OF_MOVES when the budget is exhausted and the level is incomplete', () => {
      const { level, state } = setup();
      state.movesRemaining = 0;
      state.status = 'OUT_OF_MOVES';

      expect(validateGameState(state, level).ok).toBe(true);
    });

    it('accepts LEVEL_COMPLETED when every category is complete, even with moves left', () => {
      const { level, state } = setup();
      completeAllCategories(state);
      state.movesRemaining = 3;

      expect(validateGameState(state, level).ok).toBe(true);
    });

    it('accepts a winning move that uses the last move', () => {
      const { level, state } = setup();
      completeAllCategories(state);

      expect(validateGameState(state, level).ok).toBe(true);
    });

    it('rejects OUT_OF_MOVES when every category is complete', () => {
      const { level, state } = setup();
      completeAllCategories(state);
      state.status = 'OUT_OF_MOVES';

      expectIssue(level, state, 'STATUS_INCONSISTENT', 'status');
    });

    it('rejects PLAYING when every category is complete', () => {
      const { level, state } = setup();
      completeAllCategories(state);
      state.status = 'PLAYING';

      expectIssue(level, state, 'STATUS_INCONSISTENT', 'status');
    });
  });
});

describe('saved words (docs/game-rules.md §8.6)', () => {
  const OWNER = TEST_CARD_IDS.categoryPets;
  const PATH = `savedWordIds.${OWNER}`;

  function saveWord(state: RawGameState, wordId: string, ownerId: string = OWNER): void {
    removeCardFromTableau(state, wordId);
    removeCardFromPiles(state, wordId);
    findStateCard(state, wordId).faceUp = true;
    state.savedWordIds[ownerId] = [...(state.savedWordIds[ownerId] ?? []), wordId];
  }

  it('accepts a saved word of the category card that keeps it', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.cat);

    expect(validateGameState(state, level).ok).toBe(true);
  });

  it.each([
    ['a missing field', undefined, 'savedWordIds'],
    ['a list instead of an object', [], 'savedWordIds'],
    ['an empty list', { [OWNER]: [] }, PATH],
    ['a value that is not a list', { [OWNER]: 'word-pets-cat' }, PATH],
  ])('rejects %s', (_name, savedWordIds, path) => {
    const { level, state } = setup();
    state.savedWordIds = savedWordIds as unknown as RawGameState['savedWordIds'];

    expectIssue(level, state, 'STATE_SAVED_WORDS_INVALID', path);
  });

  it('rejects an owner key that is not a card ID', () => {
    const { level, state } = setup();
    state.savedWordIds[''] = [TEST_CARD_IDS.cat];

    expectIssue(level, state, 'CARD_ID_INVALID');
  });

  it('rejects an owner that is not a category card', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.cat, TEST_CARD_IDS.tulip);

    expectIssue(level, state, 'SAVED_WORDS_OWNER_INVALID', `savedWordIds.${TEST_CARD_IDS.tulip}`);
  });

  it('rejects an owner that sits in a foundation slot', () => {
    const { level, state } = setup();
    activateCategory(state, OWNER);
    saveWord(state, TEST_CARD_IDS.cat);

    expectIssue(level, state, 'SAVED_WORDS_OWNER_IN_SLOT', PATH);
  });

  it('rejects a saved word of another category', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.tulip);

    expectIssue(level, state, 'SAVED_WORD_CATEGORY_MISMATCH', `${PATH}[0]`);
  });

  it('rejects a face-down saved word', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.cat);
    findStateCard(state, TEST_CARD_IDS.cat).faceUp = false;

    expectIssue(level, state, 'SAVED_WORD_FACE_DOWN', `${PATH}[0]`);
  });

  it('rejects a category card saved as a word', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.categoryFlowers);

    expectIssue(level, state, 'SAVED_WORD_INVALID', `${PATH}[0]`);
  });

  it('rejects as many saved words as the category requires', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.cat);
    saveWord(state, TEST_CARD_IDS.dog);

    expectIssue(level, state, 'SAVED_WORDS_TOO_MANY', PATH);
  });

  it('rejects a saved word that is also in the draw pile', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.cat);
    state.drawPile.push(TEST_CARD_IDS.cat);
    findStateCard(state, TEST_CARD_IDS.cat).faceUp = false;

    expectIssue(level, state, 'CARD_LOCATION_DUPLICATE', `${PATH}[0]`);
  });

  it('rejects a saved word that is also removed', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.cat);
    state.removedCardIds.push(TEST_CARD_IDS.cat);

    expectIssue(level, state, 'CARD_REMOVED_AND_ACTIVE', `cards.${TEST_CARD_IDS.cat}`);
  });

  it('rejects a saved word of a completed category', () => {
    const { level, state } = setup();
    saveWord(state, TEST_CARD_IDS.cat);
    state.completedCategoryIds.push('pets');

    expectIssue(level, state, 'COMPLETED_CATEGORY_HAS_ACTIVE_CARDS');
  });
});
