import type { CardId } from '../value-objects/card-id';

export type FoundationSlot = {
  readonly categoryCardId: CardId | null;
  readonly assignedWordIds: readonly CardId[];
};

export function createEmptyFoundationSlot(): FoundationSlot {
  return {
    categoryCardId: null,
    assignedWordIds: [],
  };
}
