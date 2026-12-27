import type { ReactNode } from 'react';
import { useEffect } from 'react';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import { useDrag } from '../drag/drag-context';
import { usePlayOnChange } from '../hooks/use-play-on-change';
import { CARD_LIFT, LIFT_MS, SHAKE_MS, shakeOffset } from '../layout/card-motion-pose';
import { useBoardEffects } from './board-effects-context';

export type CardMotionProps = {
  readonly cardId: CardId;
  readonly children: ReactNode;
};

/**
 * Moves a card's own drawing without moving the card: it sits inside `DraggableCard`, so a drag
 * measures the card at rest. It is always mounted. The selected card and its stack lift, unless
 * they are carried, so a snap-back lands without a jump. A refused card shakes; a flying card is
 * invisible here and keeps taking taps.
 */
export function CardMotion({ cardId, children }: CardMotionProps) {
  const { flyingCardIds, liftedCardIds, refusal } = useBoardEffects();
  const { isCarried } = useDrag();
  const lifted = liftedCardIds.has(cardId) && !isCarried(cardId);
  const shake = usePlayOnChange(refusal?.cardIds.includes(cardId) ? refusal.id : null, SHAKE_MS);
  const lift = useSharedValue(lifted ? -CARD_LIFT : 0);
  useEffect(() => {
    // It always plays (ADR-0025).
    lift.set(
      withTiming(lifted ? -CARD_LIFT : 0, {
        duration: LIFT_MS,
        reduceMotion: ReduceMotion.Never,
      }),
    );
  }, [lifted, lift]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeOffset(shake.get()) }, { translateY: lift.get() }],
  }));
  return (
    <Animated.View testID={`card-motion-${cardId}`} style={style}>
      {/* Static, so the card shows again in the frame in which its flight goes. */}
      <Animated.View style={flyingCardIds.has(cardId) ? { opacity: 0 } : undefined}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}
