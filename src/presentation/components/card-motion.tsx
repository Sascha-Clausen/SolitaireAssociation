import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import { useBoardEffects } from './board-effects-context';

export type CardMotionProps = {
  readonly cardId: CardId;
  readonly children: ReactNode;
};

/**
 * Moves a card's own drawing without moving the card: it sits inside `DraggableCard`, so a drag
 * measures the card at rest. It is always mounted. A flying card is invisible here and keeps taking
 * taps.
 */
export function CardMotion({ cardId, children }: CardMotionProps) {
  const { flyingCardIds } = useBoardEffects();
  return (
    <View
      testID={`card-motion-${cardId}`}
      style={flyingCardIds.has(cardId) ? { opacity: 0 } : undefined}
    >
      {children}
    </View>
  );
}
