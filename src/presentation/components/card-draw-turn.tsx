import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { CardId } from '@/domain/value-objects/card-id';
import { DRAW_TURN_MS, drawTurnPose } from '../layout/draw-turn';
import { CardBack } from './card-back';
import { CardFlip } from './card-flip';

export type CardDrawTurnProps = {
  readonly cardId: CardId;
  readonly cardWidth: number;
  readonly cardHeight: number;
  /** How far right the draw pile is. Read once, at mount. */
  readonly distance: number;
  readonly onEnd: () => void;
  /** A copy of the card's face. */
  readonly children: ReactNode;
};

/**
 * A copy of a drawn card that turns over from the draw pile onto its place, once, at mount. It lies
 * over the real card and never takes a touch.
 */
export function CardDrawTurn({
  cardId,
  cardWidth,
  cardHeight,
  distance: initialDistance,
  onEnd,
  children,
}: CardDrawTurnProps) {
  // A card drawn meanwhile moves this card's place, and the place slides from where it was.
  const [distance] = useState(initialDistance);
  const progress = useSharedValue(0);
  const end = useRef(onEnd);

  useEffect(() => {
    end.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    const finish = () => end.current();
    progress.set(
      withTiming(
        1,
        // The turn always plays (ADR-0025).
        {
          duration: DRAW_TURN_MS,
          easing: Easing.out(Easing.quad),
          reduceMotion: ReduceMotion.Never,
        },
        (finished) => {
          'worklet';
          if (finished) scheduleOnRN(finish);
        },
      ),
    );
  }, [progress]);

  const flightStyle = useAnimatedStyle(() => {
    const { translateX, scale } = drawTurnPose(progress.get(), distance);
    return { transform: [{ translateX }, { scale }] };
  });
  return (
    <Animated.View
      testID={`draw-turn-${cardId}`}
      pointerEvents="none"
      style={[styles.side, { width: cardWidth, height: cardHeight }, flightStyle]}
    >
      <CardFlip
        progress={progress}
        cardWidth={cardWidth}
        back={<CardBack width={cardWidth} height={cardHeight} />}
        face={children}
        backTestID={`draw-turn-back-${cardId}`}
        faceTestID={`draw-turn-face-${cardId}`}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  side: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
