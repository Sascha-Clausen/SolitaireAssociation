/* istanbul ignore file -- runtime-free type model */

import type { Card } from '../entities/card';
import type { Category } from '../entities/category';
import type { FoundationSlot } from '../entities/foundation-slot';
import type { Lock } from '../entities/lock';
import type { CardId } from '../value-objects/card-id';
import type { CategoryId } from '../value-objects/category-id';
import type { GameStatus } from '../value-objects/game-status';

export type CardRegistry = Readonly<Record<CardId, Card>>;

export type SavedWordIds = Readonly<Record<CardId, readonly CardId[]>>;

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
  /** Copied from the level, like `categories`. Empty when the level has no locks. */
  readonly locks: readonly Lock[];
  /** Keys that have turned face-up at least once. A collected key stays collected. */
  readonly collectedKeyIds: readonly CardId[];
  /** Words a sent-back category card keeps, by its card ID (docs/game-rules.md §8.6). No entry means none. */
  readonly savedWordIds: SavedWordIds;
};
