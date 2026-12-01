import type { FoundationSlot } from '../entities/foundation-slot';
import type { GameState } from '../models/game-state';
import type { CategoryId } from '../value-objects/category-id';

export function isFoundationSlotEmpty(slot: FoundationSlot): boolean {
  return slot.categoryCardId === null && slot.assignedWordIds.length === 0;
}

/**
 * Reads the category activated in a slot. Returns null for an empty slot or a slot whose
 * category card is missing or not a category card.
 */
export function getActiveCategoryId(state: GameState, slotIndex: number): CategoryId | null {
  const slot = state.foundation[slotIndex];
  if (!slot || slot.categoryCardId === null) {
    return null;
  }

  const card = state.cards[slot.categoryCardId];
  if (!card || card.type !== 'category') {
    return null;
  }

  return card.categoryId;
}

export function findFreeFoundationSlot(state: GameState): number | null {
  for (let slotIndex = 0; slotIndex < state.foundation.length; slotIndex += 1) {
    if (isFoundationSlotEmpty(state.foundation[slotIndex])) {
      return slotIndex;
    }
  }

  return null;
}
