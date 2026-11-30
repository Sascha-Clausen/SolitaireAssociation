import { isRecord } from '../models/validation';
import { parseCardId, type CardId } from '../value-objects/card-id';

export type FoundationSlot = {
  readonly categoryCardId: CardId | null;
  readonly assignedWordIds: readonly CardId[];
};

export const EMPTY_FOUNDATION_SLOT: FoundationSlot = Object.freeze({
  categoryCardId: null,
  assignedWordIds: Object.freeze([]) as readonly CardId[],
});

export function createEmptyFoundationSlot(): FoundationSlot {
  return {
    categoryCardId: null,
    assignedWordIds: [],
  };
}

export function isEmptyFoundationSlot(slot: FoundationSlot): boolean {
  return slot.categoryCardId === null && slot.assignedWordIds.length === 0;
}

export function isFoundationSlot(value: unknown): value is FoundationSlot {
  if (!isRecord(value)) {
    return false;
  }

  if (value.categoryCardId !== null && !parseCardId(value.categoryCardId).ok) {
    return false;
  }

  return (
    Array.isArray(value.assignedWordIds) &&
    value.assignedWordIds.every((cardId) => parseCardId(cardId).ok)
  );
}
