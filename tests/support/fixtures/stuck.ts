import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import {
  cardId,
  categoryCardId,
  createFixture,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { play } from '@tests/support/fixtures/locks';

export const RED = wordCardId('colors', 'Red');
export const BLUE = wordCardId('colors', 'Blue');
export const COLORS = categoryCardId('colors');
export const DOG = wordCardId('pets', 'Dog');
export const CAT = wordCardId('pets', 'Cat');
export const PETS = categoryCardId('pets');
export const TULIP = wordCardId('flowers', 'Tulip');
export const ROSE = wordCardId('flowers', 'Rose');
export const FLOWERS = categoryCardId('flowers');
export const APPLE = wordCardId('fruits', 'Apple');
export const PEAR = wordCardId('fruits', 'Pear');
export const FRUITS = categoryCardId('fruits');

/** One slot, two columns. Activating Colors, which holds Blue, leaves no useful move. */
export const STUCK_SPEC: LevelSpec = {
  id: 'level-stuck',
  name: 'Stuck Level',
  moves: 40,
  foundationSlots: 1,
  categories: [
    { id: 'colors', name: 'Colors', words: ['Red', 'Blue'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'fruits', name: 'Fruits', words: ['Apple', 'Pear'] },
  ],
  tableau: [
    [PETS, RED, DOG],
    [CAT, ROSE, FLOWERS, TULIP, BLUE, COLORS],
  ],
  drawPile: [APPLE, PEAR, FRUITS],
  faceUp: { [BLUE]: true },
};

export const ACTIVATE_COLORS: GameAction = {
  type: 'ACTIVATE_CATEGORY',
  cardId: cardId(COLORS),
  slotIndex: 0,
};

/** The level, and its state after Colors (with Blue) is activated into slot 0: stuck. */
export function createStuckFixture(spec: LevelSpec = STUCK_SPEC): {
  level: LevelDefinition;
  state: GameState;
} {
  const { level, state } = createFixture(spec);
  return { level, state: play(state, ACTIVATE_COLORS) };
}
