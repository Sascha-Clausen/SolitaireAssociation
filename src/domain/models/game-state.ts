/* istanbul ignore file -- runtime-free type model */

import type { Card } from '../entities/card';
import type { Category } from '../entities/category';
import type { FoundationSlot } from '../entities/foundation-slot';
import type { CardId } from '../value-objects/card-id';
import type { CategoryId } from '../value-objects/category-id';
import type { GameStatus } from '../value-objects/game-status';

export type CardRegistry = Readonly<Record<CardId, Card>>;

/**
 * The complete mutable game state.
 *
 * Selection is presentation state and deliberately lives outside this model. The level
 * definition remains the immutable source of truth for categories, card definitions, and the
 * initial board layout.
 */
export type GameState = {
  readonly levelId: string;
  readonly status: GameStatus;
  readonly categories: readonly Category[];
  readonly cards: CardRegistry;
  readonly tableau: readonly (readonly CardId[])[];
  readonly drawPile: readonly CardId[];
  readonly wastePile: readonly CardId[];
  readonly foundation: readonly FoundationSlot[];
  readonly completedCategoryIds: readonly CategoryId[];
  readonly removedCardIds: readonly CardId[];
  readonly movesRemaining: number;
};
