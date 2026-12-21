import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import {
  cardId,
  categoryCardId,
  createFixture,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';

/**
 * Small levels with locks, for tests of the lock rules. IDs follow the engine fixtures.
 */

export const CAT = wordCardId('pets', 'Cat');
export const DOG = wordCardId('pets', 'Dog');
export const ROSE = wordCardId('flowers', 'Rose');
export const TULIP = wordCardId('flowers', 'Tulip');
export const RED = wordCardId('colors', 'Red');
export const BLUE = wordCardId('colors', 'Blue');
export const PETS = categoryCardId('pets');
export const FLOWERS = categoryCardId('flowers');
export const COLORS = categoryCardId('colors');

const CATEGORIES: LevelSpec['categories'] = [
  { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
  { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  { id: 'colors', name: 'Colors', words: ['Red', 'Blue'] },
];

/**
 * One lock on a column top: the Colors card (red). Its keys are Cat, under the Pets card, and
 * Rose, under the Flowers card. Tulip is in the draw pile.
 */
export const TOP_LOCK_SPEC: LevelSpec = {
  id: 'level-top-lock',
  moves: 40,
  foundationSlots: 2,
  categories: CATEGORIES,
  tableau: [
    [ROSE, FLOWERS],
    [CAT, PETS],
    [DOG, RED],
    [BLUE, COLORS],
  ],
  drawPile: [TULIP],
  locks: [{ card: COLORS, color: 'red', keys: [CAT, ROSE] }],
};

/**
 * One buried lock: the Pets card (violet) lies under Tulip. Its key, Cat, is under the Colors
 * card in another column.
 */
export const BURIED_LOCK_SPEC: LevelSpec = {
  id: 'level-buried-lock',
  moves: 40,
  foundationSlots: 2,
  categories: CATEGORIES,
  tableau: [
    [PETS, TULIP],
    [CAT, COLORS],
    [BLUE, RED],
    [DOG, FLOWERS],
  ],
  drawPile: [ROSE],
  locks: [{ card: PETS, color: 'violet', keys: [CAT] }],
};

/**
 * A chain: lock B (the Colors card) opens with Rose, under the Flowers card, and Cat, the key of
 * lock A (the Pets card), lies under B. Tulip is in the draw pile.
 */
export const CHAIN_SPEC: LevelSpec = {
  id: 'level-chain',
  moves: 40,
  foundationSlots: 2,
  categories: CATEGORIES,
  tableau: [
    [CAT, COLORS],
    [DOG, PETS],
    [BLUE, RED],
    [ROSE, FLOWERS],
  ],
  drawPile: [TULIP],
  locks: [
    { card: PETS, color: 'red', keys: [CAT] },
    { card: COLORS, color: 'orange', keys: [ROSE] },
  ],
};

/** Plays CHAIN_SPEC to the end: Rose opens Colors, which uncovers Cat, the key of Pets. */
export const CHAIN_SOLUTION: readonly GameAction[] = [
  { type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 0 },
  { type: 'ASSIGN_WORD', cardId: cardId(ROSE), slotIndex: 0 },
  { type: 'DRAW_CARD' },
  { type: 'ASSIGN_WORD', cardId: cardId(TULIP), slotIndex: 0 },
  { type: 'ACTIVATE_CATEGORY', cardId: cardId(COLORS), slotIndex: 0 },
  { type: 'ASSIGN_WORD', cardId: cardId(RED), slotIndex: 0 },
  { type: 'ASSIGN_WORD', cardId: cardId(BLUE), slotIndex: 0 },
  { type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 },
  { type: 'ASSIGN_WORD', cardId: cardId(CAT), slotIndex: 0 },
  { type: 'ASSIGN_WORD', cardId: cardId(DOG), slotIndex: 0 },
];

export function createLockFixture(spec: LevelSpec) {
  return createFixture(spec);
}

/** Validates and applies one action; throws when the engine rejects it. */
export function play(state: GameState, action: GameAction): GameState {
  const validated = validateGameAction(state, action);
  if (!validated.ok) {
    throw new Error(`Rejected ${action.type}: ${validated.rejection.code}`);
  }
  return gameReducer(state, validated.action).state;
}

export function playAll(state: GameState, actions: readonly GameAction[]): GameState {
  return actions.reduce(play, state);
}
