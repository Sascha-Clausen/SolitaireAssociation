import type { ReactNode } from 'react';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import { usePlayOnChange } from '../hooks/use-play-on-change';
import { SHAKE_MS, shakeOffset } from '../layout/card-motion-pose';
import { useBoardEffects } from './board-effects-context';

export type CardMotionProps = {
  readonly cardId: CardId;
  readonly children: ReactNode;
};

/**
 * Moves a card's own drawing without moving the card: it sits inside `DraggableCard`, so a drag
 * measures the card at rest. It is always mounted. A refused card shakes; a flying card is
 * invisible here and keeps taking taps.
 */
export function CardMotion({ cardId, children }: CardMotionProps) {
  const { flyingCardIds, refusal } = useBoardEffects();
  const shake = usePlayOnChange(refusal?.cardIds.includes(cardId) ? refusal.id : null, SHAKE_MS);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeOffset(shake.get()) }],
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
