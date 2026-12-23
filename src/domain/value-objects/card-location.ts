import type { CardId } from './card-id';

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

export type CardLocation =
  | TableauLocation
  | DrawPileLocation
  | WastePileLocation
  | FoundationCategoryLocation
  | FoundationWordLocation
  | SavedWordLocation;
