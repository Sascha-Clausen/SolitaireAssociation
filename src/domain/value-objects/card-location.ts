import { isNonNegativeInteger, isRecord } from '../models/validation';
import { parseCardId, type CardId } from './card-id';

export type TableauLocation = {
  readonly kind: 'tableau';
  readonly columnIndex: number;
  readonly cardIndex: number;
};

export type DrawPileLocation = {
  readonly kind: 'drawPile';
  readonly index: number;
};

export type WastePileLocation = {
  readonly kind: 'wastePile';
  readonly index: number;
};

export type FoundationCategoryLocation = {
  readonly kind: 'foundation';
  readonly slotIndex: number;
  readonly role: 'category';
};

export type FoundationWordLocation = {
  readonly kind: 'foundation';
  readonly slotIndex: number;
  readonly role: 'word';
  readonly wordIndex: number;
};

export type SavedWordLocation = {
  readonly kind: 'saved';
  readonly categoryCardId: CardId;
  readonly wordIndex: number;
};

export type RemovedLocation = {
  readonly kind: 'removed';
};

export type CardLocation =
  | TableauLocation
  | DrawPileLocation
  | WastePileLocation
  | FoundationCategoryLocation
  | FoundationWordLocation
  | SavedWordLocation
  | RemovedLocation;

export function isCardLocation(value: unknown): value is CardLocation {
  if (!isRecord(value)) {
    return false;
  }

  switch (value.kind) {
    case 'tableau':
      return isNonNegativeInteger(value.columnIndex) && isNonNegativeInteger(value.cardIndex);
    case 'drawPile':
    case 'wastePile':
      return isNonNegativeInteger(value.index);
    case 'foundation':
      if (!isNonNegativeInteger(value.slotIndex)) {
        return false;
      }
      if (value.role === 'category') {
        return true;
      }
      return value.role === 'word' && isNonNegativeInteger(value.wordIndex);
    case 'saved':
      return parseCardId(value.categoryCardId).ok && isNonNegativeInteger(value.wordIndex);
    case 'removed':
      return true;
    default:
      return false;
  }
}

export function isActiveLocation(location: CardLocation): boolean {
  return location.kind !== 'removed';
}

/**
 * A stable key for a card location. Foundation locations include the card's role so each
 * location identifies exactly one card.
 */
export function locationKey(location: CardLocation): string {
  switch (location.kind) {
    case 'tableau':
      return `tableau:${location.columnIndex}:${location.cardIndex}`;
    case 'drawPile':
      return `drawPile:${location.index}`;
    case 'wastePile':
      return `wastePile:${location.index}`;
    case 'foundation':
      return location.role === 'category'
        ? `foundation:${location.slotIndex}:category`
        : `foundation:${location.slotIndex}:word:${location.wordIndex}`;
    case 'saved':
      return `saved:${location.categoryCardId}:${location.wordIndex}`;
    case 'removed':
      return 'removed';
  }
}

export function locationsEqual(left: CardLocation, right: CardLocation): boolean {
  return locationKey(left) === locationKey(right);
}
