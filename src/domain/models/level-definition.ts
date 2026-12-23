/* istanbul ignore file -- runtime-free type model */

import type { Card } from '../entities/card';
import type { Category } from '../entities/category';
import type { Lock } from '../entities/lock';
import type { CardId } from '../value-objects/card-id';

export type CardDefinition = Card;
export type CategoryDefinition = Category;

/**
 * The immutable initial configuration of a level.
 *
 * Runtime changes (face state, locations, moves, status) live in `GameState`, never here.
 */
export type LevelDefinition = {
  readonly id: string;
  readonly name: string;
  readonly moves: number;
  readonly foundationSlots: number;
  readonly categories: readonly CategoryDefinition[];
  readonly cards: readonly CardDefinition[];
  readonly tableau: readonly (readonly CardId[])[];
  readonly drawPile: readonly CardId[];
  /** Absent means no locks. A lock dealt as a column top stays face-up here; the initializer turns it face-down. */
  readonly locks?: readonly Lock[];
};
