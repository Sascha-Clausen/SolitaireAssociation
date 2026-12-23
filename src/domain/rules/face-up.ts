import type { CardRegistry } from '../models/game-state';
import type { CardId } from '../value-objects/card-id';

/** Turns one card face-up or face-down. Returns the same registry when nothing changes. */
export function withFaceUp(cards: CardRegistry, cardId: CardId, faceUp: boolean): CardRegistry {
  const card = cards[cardId];
  if (!card || card.faceUp === faceUp) {
    return cards;
  }

  return { ...cards, [cardId]: { ...card, faceUp } } as CardRegistry;
}
