import type { CardId } from '../value-objects/card-id';

/** The color a lock and its keys share. Seed-picked per level; the theme gives the values. */
export type LockColor = 'red' | 'orange' | 'violet' | 'white';

export const LOCK_COLORS: readonly LockColor[] = ['red', 'orange', 'violet', 'white'];

/** The most locks one level has: one per color. */
export const MAX_LOCKS = LOCK_COLORS.length;

/**
 * A locked card and the cards that open it (`docs/game-rules.md` §13). The lock card's ID is the
 * lock's identity. Each key is an ordinary word or category card of its own.
 */
export type Lock = {
  readonly cardId: CardId;
  readonly color: LockColor;
  readonly keyCardIds: readonly CardId[];
};

export function isLockColor(value: unknown): value is LockColor {
  return typeof value === 'string' && (LOCK_COLORS as readonly string[]).includes(value);
}
