import type { CardId } from '../value-objects/card-id';
import type { CategoryId } from '../value-objects/category-id';

type CardBase = {
  readonly id: CardId;
  readonly categoryId: CategoryId;
  readonly faceUp: boolean;
};

export type WordCard = CardBase & {
  readonly type: 'word';
  readonly text: string;
};

export type CategoryCard = CardBase & {
  readonly type: 'category';
  readonly name: string;
};

export type Card = WordCard | CategoryCard;
