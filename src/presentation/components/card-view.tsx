import type { CardId } from '@/domain/value-objects/card-id';
import type { CardViewModel } from '../selectors/game-view-model';
import { CategoryCardView } from './category-card-view';
import { WordCardView } from './word-card-view';

export type CardViewProps = {
  readonly card: CardViewModel;
  readonly width: number;
  readonly height: number;
  readonly disabled?: boolean;
  readonly onPress?: (cardId: CardId) => void;
  readonly testID?: string;
};

/**
 * Renders the right card face for a view-model card. It only forwards taps; it never decides
 * whether a move is legal.
 */
export function CardView({ card, width, height, disabled, onPress, testID }: CardViewProps) {
  const handlePress = onPress ? () => onPress(card.id) : undefined;

  if (card.kind === 'category') {
    return (
      <CategoryCardView
        label={card.label}
        width={width}
        height={height}
        selected={card.selected}
        disabled={disabled}
        onPress={handlePress}
        testID={testID ?? `card-${card.id}`}
      />
    );
  }

  return (
    <WordCardView
      label={card.label}
      width={width}
      height={height}
      faceUp={card.faceUp}
      selected={card.selected}
      disabled={disabled}
      onPress={handlePress}
      testID={testID ?? `card-${card.id}`}
    />
  );
}
