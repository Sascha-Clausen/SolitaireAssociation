import type { LevelDefinition } from '@/domain/models/level-definition';
import {
  isGameState,
  validateGameState,
  type GameStateValidationResult,
} from '@/domain/services/game-state-validator';
import {
  createRawGameState,
  findFoundationSlot,
  findStateCard,
  removeCardFromTableau,
  type RawGameState,
  type RawStateCard,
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
  findStateCard(state, cardId).faceUp = true;
  findFoundationSlot(state, slotIndex).categoryCardId = cardId;
}

describe('validateGameState structure', () => {
  it('rejects a category that is not an object', () => {
    const { level, state } = setup();
    state.categories[0] = null as unknown as RawGameState['categories'][number];

    expectIssue(level, state, 'STATE_CATEGORIES_INVALID', 'categories[0]');
  });

  it('rejects an invalid category ID', () => {
    const { level, state } = setup();
    state.categories[0].id = '';

    expectIssue(level, state, 'CATEGORY_ID_INVALID', 'categories[0].id');
  });

  it('rejects an empty category name', () => {
    const { level, state } = setup();
    state.categories[0].name = '';

    expectIssue(level, state, 'STATE_CATEGORIES_INVALID', 'categories[0].name');
  });

  it('rejects an invalid category requiredCount', () => {
    const { level, state } = setup();
    state.categories[0].requiredCount = 0;

    expectIssue(level, state, 'STATE_CATEGORIES_INVALID', 'categories[0].requiredCount');
  });

  it('rejects a card registry entry that is not an object', () => {
    const { level, state } = setup();
    state.cards[TEST_CARD_IDS.tulip] = null as unknown as RawStateCard;

    expectIssue(level, state, 'STATE_CARDS_INVALID', `cards.${TEST_CARD_IDS.tulip}`);
  });

  it('rejects an invalid card ID in the registry', () => {
    const { level, state } = setup();
    state.cards[TEST_CARD_IDS.tulip].id = '';

    expectIssue(level, state, 'CARD_ID_INVALID', `cards.${TEST_CARD_IDS.tulip}.id`);
  });

  it('rejects an invalid card category ID in the registry', () => {
    const { level, state } = setup();
    state.cards[TEST_CARD_IDS.tulip].categoryId = '';

    expectIssue(level, state, 'CATEGORY_ID_INVALID', `cards.${TEST_CARD_IDS.tulip}.categoryId`);
  });

  it('rejects a word card with empty text', () => {
    const { level, state } = setup();
    state.cards[TEST_CARD_IDS.tulip].text = '';

    expectIssue(level, state, 'STATE_CARDS_INVALID', `cards.${TEST_CARD_IDS.tulip}.text`);
  });

  it('rejects a category card with an empty name', () => {
    const { level, state } = setup();
    state.cards[TEST_CARD_IDS.categoryFlowers].name = '';

    expectIssue(level, state, 'STATE_CARDS_INVALID', `cards.${TEST_CARD_IDS.categoryFlowers}.name`);
  });

  it('rejects a tableau column that is not an array', () => {
    const { level, state } = setup();
    state.tableau[0] = null as unknown as unknown[];

    expectIssue(level, state, 'STATE_TABLEAU_INVALID', 'tableau[0]');
  });

  it('rejects an invalid card ID in the tableau', () => {
    const { level, state } = setup();
    state.tableau[0].push('');

    expectIssue(level, state, 'CARD_ID_INVALID', 'tableau[0][2]');
  });

  it('rejects an invalid card ID in the draw pile', () => {
    const { level, state } = setup();
    state.drawPile.push('');

    expectIssue(level, state, 'CARD_ID_INVALID', 'drawPile[2]');
  });

  it('rejects an invalid category ID in completedCategoryIds', () => {
    const { level, state } = setup();
    state.completedCategoryIds.push('');

    expectIssue(level, state, 'CATEGORY_ID_INVALID', 'completedCategoryIds[0]');
  });

  it('rejects foundation assignedWordIds that is not an array', () => {
    const { level, state } = setup();
    findFoundationSlot(state, 0).assignedWordIds = 'not-an-array' as unknown as unknown[];

    expectIssue(level, state, 'FOUNDATION_SLOT_INVALID', 'foundation[0].assignedWordIds');
  });

  it('rejects an invalid assigned word ID', () => {
    const { level, state } = setup();
    findFoundationSlot(state, 0).assignedWordIds.push('');

    expectIssue(level, state, 'CARD_ID_INVALID', 'foundation[0].assignedWordIds[0]');
  });

  it('rejects an unknown foundation category card', () => {
    const { level, state } = setup();
    findFoundationSlot(state, 0).categoryCardId = 'missing-card';

    expectIssue(level, state, 'FOUNDATION_CATEGORY_CARD_INVALID');
  });

  it('rejects an unknown assigned word', () => {
    const { level, state } = setup();
    findFoundationSlot(state, 0).assignedWordIds.push('missing-card');

    expectIssue(level, state, 'FOUNDATION_WORD_INVALID');
  });

  it('rejects a face-down assigned word', () => {
    const { level, state } = setup();
    activateCategory(state, TEST_CARD_IDS.categoryFlowers);
    findFoundationSlot(state, 0).assignedWordIds.push(TEST_CARD_IDS.rose);

    expectIssue(level, state, 'FOUNDATION_CARD_FACE_DOWN');
  });

  it('rejects a state with a different number of categories', () => {
    const { level, state } = setup();
    state.categories.pop();

    expectIssue(level, state, 'CATEGORIES_MISMATCH', 'categories');
  });

  it('rejects duplicate category definitions in state', () => {
    const { level, state } = setup();
    state.categories[1] = { ...state.categories[0] };

    expectIssue(level, state, 'CATEGORIES_MISMATCH', 'categories');
  });

  it('rejects a state with a different number of cards', () => {
    const { level, state } = setup();
    delete state.cards[TEST_CARD_IDS.tulip];

    expectIssue(level, state, 'CARDS_MISMATCH', 'cards');
  });

  it('narrows valid and invalid states with isGameState', () => {
    const { level, state } = setup();

    expect(isGameState(state, level)).toBe(true);

    state.movesRemaining = 0;

    expect(isGameState(state, level)).toBe(false);
  });
});
