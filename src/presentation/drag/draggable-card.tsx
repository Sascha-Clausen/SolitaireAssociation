import { useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { useDrag } from './drag-context';

type Props = {
  readonly card: CardViewModel;
  readonly stackCards: readonly CardViewModel[];
  readonly cardWidth: number;
  readonly cardHeight: number;
  /** Where the grabbed card sits in `stackCards`; the ghost lines up under the finger. */
  readonly grabIndex?: number;
  /** The visible width of a pile that is no drop target, from this card's left edge. */
  readonly homeWidth?: number;
  readonly children: ReactNode;
};

export function DraggableCard({
  card,
  stackCards,
  grabIndex,
  cardWidth,
  cardHeight,
  homeWidth,
  children,
}: Props) {
  const {
    isEnabled,
    startDrag,
    finishDrag,
    cancelDrag,
    translationX,
    translationY,
    velocityX,
    heldCardId,
    config,
  } = useDrag();
  const sourceRef = useRef<ComponentRef<typeof View>>(null);
  const started = useRef(false);

  const handleActivate = () => {
    started.current = startDrag({
      cards: stackCards,
      grabIndex,
      sourceRef,
      cardWidth,
      cardHeight,
      homeWidth,
    });
  };

  const handleRelease = (x: number, y: number, vx: number, vy: number) => {
    if (!started.current) return;
    started.current = false;
    void finishDrag({ x, y }, { x: vx, y: vy });
  };

  const handleCancel = () => {
    if (!started.current) return;
    started.current = false;
    cancelDrag();
  };

  const pan = usePanGesture({
    testID: `drag-card-${card.id}`,
    minDistance: config.minDistance,
    enabled: card.draggable,
    onActivate: () => {
      'worklet';
      scheduleOnRN(handleActivate);
    },
    onUpdate: (event) => {
      'worklet';
      // Another card may be under a finger, or still on its way back.
      if (heldCardId.get() !== card.id) return;
      translationX.set(event.translationX);
      translationY.set(event.translationY);
      velocityX.set(event.velocityX);
    },
    onDeactivate: (event) => {
      'worklet';
      if (!event.canceled)
        scheduleOnRN(
          handleRelease,
          event.translationX,
          event.translationY,
          event.velocityX,
          event.velocityY,
        );
    },
    onFinalize: (event) => {
      'worklet';
      if (event.canceled) scheduleOnRN(handleCancel);
    },
  });

  if (!isEnabled) return children;

  return (
    <GestureDetector gesture={pan}>
      <View ref={sourceRef} collapsable={false}>
        {children}
      </View>
    </GestureDetector>
  );
}
