import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { DEFAULT_MOVE_RULES, type MoveRules } from '@/domain/models/move-rules';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  categoryCardId,
  cardId,
  categoryId,
  createFixture,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';

// docs/game-rules.md §9: the Wrong association option decides what an incorrect association costs.

const SPEC: LevelSpec = {
  id: 'level-association-cost',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'colors', name: 'Colors', words: ['Red'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('colors', 'Red'), categoryCardId('colors')],
    [],
  ],
  drawPile: [wordCardId('flowers', 'Rose')],
};

const catFlowers = cardId(categoryCardId('flowers'));
const catColors = cardId(categoryCardId('colors'));
const tulip = cardId(wordCardId('flowers', 'Tulip'));
const red = cardId(wordCardId('colors', 'Red'));
const FREE: MoveRules = { incorrectAssociationCost: 0 };

function apply(
  state: GameState,
  action: GameAction,
  rules?: MoveRules,
): ReturnType<typeof gameReducer> {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Action rejected: ${validation.rejection.code}`);
  }
  return gameReducer(state, validation.action, rules);
}

/** Flowers in slot 0, Colors in slot 1, Red on top of column 1: Red → slot 0 is incorrect. */
function setup(): GameState {
  const { state } = createFixture(SPEC);
  const flowers = apply(state, { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 0 });
  return apply(flowers.state, { type: 'ACTIVATE_CATEGORY', cardId: catColors, slotIndex: 1 }).state;
}

const wrongAssignment: GameAction = { type: 'ASSIGN_WORD', cardId: red, slotIndex: 0 };

describe('gameReducer incorrect association cost', () => {
  it('charges one move by default', () => {
    expect(DEFAULT_MOVE_RULES).toEqual({ incorrectAssociationCost: 1 });
    const before = setup();

    expect(apply(before, wrongAssignment).state.movesRemaining).toBe(before.movesRemaining - 1);
    expect(apply(before, wrongAssignment, DEFAULT_MOVE_RULES).state.movesRemaining).toBe(
      before.movesRemaining - 1,
    );
  });

  it('leaves the state unchanged and still reports the association when free', () => {
    const before = setup();
    const { state: next, outcome } = apply(before, wrongAssignment, FREE);

    expect(next).toEqual(before);
    expect(outcome).toEqual({
      kind: 'INCORRECT_ASSOCIATION',
      cardId: red,
      wordCategoryId: categoryId('colors'),
      slotCategoryId: categoryId('flowers'),
    });
  });

  it('keeps playing on the last move when free', () => {
    const before = { ...setup(), movesRemaining: 1 };
    const { state: next } = apply(before, wrongAssignment, FREE);

    expect(next.movesRemaining).toBe(1);
    expect(next.status).toBe(GAME_STATUS.PLAYING);
  });

  it('still charges a correct assignment when associations are free', () => {
    const before = setup();
    const { state: next } = apply(
      before,
      { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 },
      FREE,
    );

    expect(next.movesRemaining).toBe(before.movesRemaining - 1);
  });
});
