import type { GameState } from '@/domain/models/game-state';
import { canSendBack, isStuck } from '@/domain/rules/stuck';
import { createEmptyFoundationSlot } from '@/domain/entities/foundation-slot';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { cardId, createFixture, setCardFaceUp } from '@tests/support/fixtures/engine';
import {
  APPLE,
  BLUE,
  CAT,
  COLORS,
  createStuckFixture,
  DOG,
  FLOWERS,
  FRUITS,
  PEAR,
  PETS,
  RED,
  ROSE,
  STUCK_SPEC,
  TULIP,
} from '@tests/support/fixtures/stuck';

/**
 * The stuck fixture with other piles, for cases no level layout can show on its own. Cards left
 * out of the arrangement do not matter to the rule. Every listed tableau card is face-up unless
 * it is named in `faceDown`.
 */
function arrange(piles: {
  tableau: readonly (readonly string[])[];
  drawPile?: readonly string[];
  faceDown?: readonly string[];
}): GameState {
  const faceDown = new Set(piles.faceDown ?? []);
  const state = piles.tableau
    .flat()
    .reduce(
      (next, id) => setCardFaceUp(next, cardId(id), !faceDown.has(id)),
      createStuckFixture().state,
    );

  return {
    ...state,
    tableau: piles.tableau.map((column) => column.map(cardId)),
    drawPile: (piles.drawPile ?? []).map(cardId),
  };
}

function locking(state: GameState, lockedId: string, keyId: string): GameState {
  return {
    ...state,
    locks: [{ cardId: cardId(lockedId), color: 'red', keyCardIds: [cardId(keyId)] }],
  };
}

describe('isStuck (docs/game-rules.md §8.6)', () => {
  it('is stuck when no card can go anywhere useful', () => {
    const { state } = createStuckFixture();

    expect(isStuck(state)).toBe(true);
    expect(canSendBack(state)).toBe(true);
  });

  it('is not stuck while a slot is empty and a category card is on top of a column', () => {
    expect(isStuck(createFixture(STUCK_SPEC).state)).toBe(false);
  });

  it('rule 1: a draw pile card can be assigned', () => {
    const { state } = createStuckFixture({
      ...STUCK_SPEC,
      tableau: [
        [PETS, DOG],
        [CAT, ROSE, FLOWERS, TULIP, BLUE, COLORS],
      ],
      drawPile: [APPLE, PEAR, FRUITS, RED],
    });

    expect(isStuck(state)).toBe(false);
  });

  it('rule 1: a waste card can be assigned', () => {
    const state = arrange({ tableau: [[DOG], [TULIP]] });
    const wasted = {
      ...setCardFaceUp(state, cardId(RED), true),
      wastePile: [cardId(RED), cardId(APPLE)],
    };

    expect(isStuck(wasted)).toBe(false);
  });

  it('rule 1: a slot is empty and a category card is in the draw pile', () => {
    const { state } = createStuckFixture();
    const sentBack: GameState = {
      ...setCardFaceUp(state, cardId(COLORS), false),
      foundation: [createEmptyFoundationSlot()],
      drawPile: [cardId(COLORS), ...state.drawPile],
      savedWordIds: { [cardId(COLORS)]: [cardId(BLUE)] },
    };

    expect(isStuck(sentBack)).toBe(false);
  });

  it('rule 1: a locked lock on a column top counts as no card', () => {
    const state = arrange({ tableau: [[DOG], [RED]], faceDown: [RED] });

    expect(isStuck(locking(state, RED, CAT))).toBe(true);
  });

  it('rule 2: a move exposes a face-down card', () => {
    const { state } = createStuckFixture({
      ...STUCK_SPEC,
      tableau: [
        [PETS, RED, DOG],
        [TULIP, ROSE, FLOWERS, CAT, BLUE, COLORS],
      ],
    });

    expect(isStuck(state)).toBe(false);
  });

  it('rule 2: a move empties a column', () => {
    const { state } = createStuckFixture({
      ...STUCK_SPEC,
      tableau: [[DOG], [CAT], [PETS, RED, ROSE, FLOWERS, TULIP, BLUE, COLORS]],
    });

    expect(isStuck(state)).toBe(false);
  });

  it('rule 2: a move uncovers a face-up card that can then be assigned', () => {
    const state = arrange({ tableau: [[RED, DOG], [TULIP], []] });

    expect(isStuck(state)).toBe(false);
  });

  it('rule 2: a move uncovers a face-up card that still cannot go anywhere', () => {
    const state = arrange({ tableau: [[APPLE, DOG], [TULIP], []] });

    expect(isStuck(state)).toBe(true);
  });

  it('rule 2: a move of a whole column into an empty column does not count', () => {
    const state = arrange({ tableau: [[DOG], [TULIP], []] });

    expect(isStuck(state)).toBe(true);
  });

  it('rule 2: exposing a locked lock does not count, because it does not flip', () => {
    const state = arrange({ tableau: [[RED, DOG], [TULIP], []], faceDown: [RED] });

    expect(isStuck(locking(state, RED, CAT))).toBe(true);
    expect(isStuck({ ...locking(state, RED, CAT), collectedKeyIds: [cardId(CAT)] })).toBe(false);
  });

  it('rule 3: a draw pile card fits a column top', () => {
    const { state } = createStuckFixture({
      ...STUCK_SPEC,
      tableau: [
        [PETS, RED, DOG],
        [CAT, FLOWERS, TULIP, BLUE, COLORS],
      ],
      drawPile: [APPLE, PEAR, FRUITS, ROSE],
    });

    expect(isStuck(state)).toBe(false);
  });

  it('rule 3: an empty column takes a card while the draw pile has one', () => {
    const state = arrange({ tableau: [[DOG], [TULIP], []], drawPile: [APPLE] });

    expect(isStuck(state)).toBe(false);
  });

  it.each([GAME_STATUS.OUT_OF_MOVES, GAME_STATUS.LEVEL_COMPLETED])(
    'is never stuck when the status is %s',
    (status) => {
      const { state } = createStuckFixture();

      expect(isStuck({ ...state, status })).toBe(false);
      expect(canSendBack({ ...state, status })).toBe(false);
    },
  );

  it('offers no Send back when stuck with no occupied slot', () => {
    const state = {
      ...arrange({ tableau: [[DOG], [TULIP]] }),
      foundation: [createEmptyFoundationSlot()],
    };

    expect(isStuck(state)).toBe(true);
    expect(canSendBack(state)).toBe(false);
  });
});
