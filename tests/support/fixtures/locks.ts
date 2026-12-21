import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import {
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
 * Rose, in the draw pile.
 */
export const TOP_LOCK_SPEC: LevelSpec = {
  id: 'level-top-lock',
  moves: 40,
  foundationSlots: 2,
  categories: CATEGORIES,
  tableau: [
    [TULIP, FLOWERS],
    [CAT, PETS],
    [DOG, RED],
    [BLUE, COLORS],
  ],
  drawPile: [ROSE],
  locks: [{ card: COLORS, color: 'red', keys: [CAT, ROSE] }],
};

/**
 * One buried lock: the Pets card (violet) lies under Tulip. Its key, Cat, is on the draw pile.
 */
export const BURIED_LOCK_SPEC: LevelSpec = {
  id: 'level-buried-lock',
  moves: 40,
  foundationSlots: 2,
  categories: CATEGORIES,
  tableau: [[PETS, TULIP], [DOG, FLOWERS], [BLUE, RED], [COLORS]],
  drawPile: [ROSE, CAT],
  locks: [{ card: PETS, color: 'violet', keys: [CAT] }],
};

/**
 * A chain: lock B (the Colors card) opens with Rose from the draw pile, and Cat, the key of lock
 * A (the Pets card), lies under B.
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
    [TULIP, FLOWERS],
  ],
  drawPile: [ROSE],
  locks: [
    { card: PETS, color: 'red', keys: [CAT] },
    { card: COLORS, color: 'orange', keys: [ROSE] },
  ],
};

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
