import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import type { CardViewModel } from '../selectors/game-view-model';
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
/** The quick flip that shows a card once its lock has opened. */
const REVEAL_MS = 220;

/**
 * A one-shot flip when a locked card opens: it squeezes shut and opens on its face. A locked card
 * that stops being the column top (an undo covers it again) is still locked, so it does not flip.
 * Returns the scale to apply, or `null` when nothing is playing.
 */
function useUnlockReveal(locked: boolean, faceUp: boolean): Animated.Value | null {
  const wasLocked = useRef(locked);
  const [scaleX, setScaleX] = useState<Animated.Value | null>(null);
  useLayoutEffect(() => {
    if (wasLocked.current && !locked && faceUp) {
      const value = new Animated.Value(0);
      setScaleX(value);
      Animated.timing(value, { toValue: 1, duration: REVEAL_MS, useNativeDriver: true }).start(() =>
        setScaleX(null),
      );
    }
    wasLocked.current = locked;
  }, [locked, faceUp]);
  return scaleX;
}

function Revealed({
  scaleX,
  testID,
  children,
}: {
  scaleX: Animated.Value;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <Animated.View testID={testID} style={{ transform: [{ scaleX }] }}>
      {children}
    </Animated.View>
  );
}

/**
 * Renders the right card face for a view-model card. It only forwards taps; it never decides
 * whether a move is legal.
 */
export function CardView(props: CardViewProps) {
  const scaleX = useUnlockReveal(props.card.locked === true, props.card.faceUp);
  const face = <CardFace {...props} />;
  if (scaleX === null) {
    return face;
  }
  const revealID = props.testID ?? `card-${props.card.id}`;
  return (
    <Revealed scaleX={scaleX} testID={`${revealID}-reveal`}>
      {face}
    </Revealed>
  );
}

function CardFace({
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
