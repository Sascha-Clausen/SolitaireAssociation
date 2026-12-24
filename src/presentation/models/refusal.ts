import type { CardId } from '@/domain/value-objects/card-id';

/** What a refused move or tap points at (`docs/game-rules.md` §5.6, §8.2 and §13). */
export type Refusal = {
  readonly id: number;
  /** The cards that shake. */
  readonly cardIds: readonly CardId[];
  /** The lock that rattles. */
  readonly lockCardId: CardId | null;
  /** The slot that flashes. */
  readonly slotIndex: number | null;
};
