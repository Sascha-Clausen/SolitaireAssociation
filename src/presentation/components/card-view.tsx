import type { SharedValue } from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import type { CardViewModel } from '../selectors/game-view-model';
import { useBoardEffects } from './board-effects-context';
import { CategoryCardView } from './category-card-view';
import { LockedCardView } from './locked-card-view';
import { WordCardView } from './word-card-view';
import type { CardWordTurn } from './word-turn-views';

export type CardViewProps = {
  readonly card: CardViewModel;
  readonly width: number;
  readonly height: number;
  readonly disabled?: boolean;
  readonly onPress?: (cardId: CardId) => void;
  readonly testID?: string;
  /** Keeps the card's layout slot but makes it invisible, for example while it is being dragged. */
  readonly hidden?: boolean;
  /** Leaves the face blank, for a covered card whose word is drawn elsewhere. */
  readonly labelHidden?: boolean;
  /** Writes the label on one line in a band this tall along the top, for a covered tableau card. */
  readonly topStripHeight?: number;
  /** Fades the word in the strip. */
  readonly stripOpacity?: SharedValue<number>;
  /** Set while the word turns between its strip and its face. */
  readonly wordTurn?: CardWordTurn;
};

const hiddenStyle = { opacity: 0 } as const;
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
  hidden = false,
  labelHidden = false,
  topStripHeight,
  stripOpacity,
  wordTurn,
}: CardViewProps) {
  const style = hidden ? hiddenStyle : undefined;
  const { refusal } = useBoardEffects();
  const handlePress = onPress ? () => onPress(card.id) : undefined;

  if (card.locked && card.lockMark) {
    return (
      <LockedCardView
        lockMark={card.lockMark}
        keyCount={card.keyCount ?? null}
        width={width}
        height={height}
        onPress={handlePress}
        testID={testID ?? `card-${card.id}`}
        style={style}
        rattleKey={refusal?.lockCardId === card.id ? refusal.id : null}
      />
    );
  }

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
        style={style}
        labelHidden={labelHidden}
        topStripHeight={topStripHeight}
        stripOpacity={stripOpacity}
        lockMark={card.lockMark}
        wordCount={card.wordCount}
        stackMark={card.stackMark}
        wordTurn={wordTurn}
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
      style={style}
      labelHidden={labelHidden}
      topStripHeight={topStripHeight}
      stripOpacity={stripOpacity}
      lockMark={card.lockMark}
      wordTurn={wordTurn}
    />
  );
}
