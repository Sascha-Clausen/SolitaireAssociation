import type { CardId } from '@/domain/value-objects/card-id';
import type { CardViewModel } from '../selectors/game-view-model';
import { strings } from '../strings';
import { CategoryCardView } from './category-card-view';
import { WordCardView } from './word-card-view';

export type CardViewProps = {
  readonly card: CardViewModel;
  readonly width: number;
  readonly height: number;
  readonly disabled?: boolean;
  readonly onPress?: (cardId: CardId) => void;
  readonly testID?: string;
  /** Overrides the default select hint, for example on a valid destination. */
  readonly accessibilityHint?: string;
  /** Keeps the card's layout slot but makes it invisible, for example while it is being dragged. */
  readonly hidden?: boolean;
  /** Leaves the face blank, for a covered card whose word is drawn elsewhere. */
  readonly labelHidden?: boolean;
  /** Writes the label on one line in a band this tall along the top, for a covered tableau card. */
  readonly topStripHeight?: number;
};

const hiddenStyle = { opacity: 0 } as const;

/** The screen reader label. A face-down card never reveals its word. */
function cardLabel(card: CardViewModel): string {
  if (!card.faceUp) {
    return strings.game.faceDownCard;
  }
  if (card.kind === 'word') {
    return strings.game.wordCardLabel(card.label);
  }
  return card.wordCount
    ? strings.game.categoryCardCountLabel(card.label, card.wordCount.current, card.wordCount.total)
    : strings.game.categoryCardLabel(card.label);
}

/**
 * Renders the right card face for a view-model card. It only forwards taps; it never decides
 * whether a move is legal.
 */
export function CardView({
  card,
  width,
  height,
  disabled,
  onPress,
  testID,
  accessibilityHint: hint,
  hidden = false,
  labelHidden = false,
  topStripHeight,
}: CardViewProps) {
  const style = hidden ? hiddenStyle : undefined;
  const handlePress = onPress ? () => onPress(card.id) : undefined;
  const accessibilityLabel = cardLabel(card);
  const accessibilityHint = card.faceUp ? (hint ?? strings.game.selectCardHint) : undefined;

  if (card.kind === 'category') {
    return (
      <CategoryCardView
        label={card.label}
        width={width}
        height={height}
        faceUp={card.faceUp}
        selected={card.selected}
        disabled={disabled}
        onPress={handlePress}
        testID={testID ?? `card-${card.id}`}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={style}
        labelHidden={labelHidden}
        topStripHeight={topStripHeight}
        wordCount={card.wordCount}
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
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={style}
      labelHidden={labelHidden}
      topStripHeight={topStripHeight}
    />
  );
}
