import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CardView } from '../components/card-view';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import { stackCardOffset, tableauStripHeight } from '../layout/card-layout';
import { dragConfig } from './drag-config';
import { useDrag, type ActiveDrag, type ViewRef } from './drag-context';
import type { Rect } from './drop-zones';

/**
 * How far the ghost's top sits above the grabbed card: the offsets of the cards above the
 * stack's first card in the run, so the grabbed card stays under the finger.
 */
function leadingOffset(drag: ActiveDrag): number {
  return (drag.grabIndex ?? 0) * stackCardOffset(drag.cardWidth, drag.cardHeight);
}

/** Full-screen overlay that renders the carried cards above the board while dragging. */
export function DragLayer() {
  const { activeDrag, translationX, translationY, measure, endReturn } = useDrag();
  const reducedMotion = useReducedMotion();
  const layerRef: ViewRef = useRef(null);
  const [layer, setLayer] = useState<Rect | null>(null);
  const isActive = activeDrag !== null;
  const phase = activeDrag?.phase;

  useEffect(() => {
    if (!isActive) return;
    let current = true;
    void measure(layerRef).then((rect) => {
      if (current) setLayer(rect);
    });
    return () => {
      current = false;
    };
  }, [isActive, measure]);

  useEffect(() => {
    if (!isActive) {
      translationX.set(0);
      translationY.set(0);
      return;
    }
    if (phase !== 'returning') return;
    if (reducedMotion) {
      translationX.set(0);
      translationY.set(0);
      endReturn();
      return;
    }
    translationX.set(withTiming(0, { duration: dragConfig.snapBackMs }));
    translationY.set(
      withTiming(0, { duration: dragConfig.snapBackMs }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(endReturn);
      }),
    );
  }, [isActive, phase, reducedMotion, translationX, translationY, endReturn]);

  const ghostStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translationX.get() },
      { translateY: translationY.get() },
      { scale: dragConfig.ghostScale },
    ],
  }));

  const origin = activeDrag?.origin ?? null;

  return (
    <View
      ref={layerRef}
      collapsable={false}
      pointerEvents="none"
      testID="drag-layer"
      style={StyleSheet.absoluteFill}
    >
      {activeDrag && origin ? (
        <Animated.View
          testID="drag-ghost"
          style={[
            styles.ghost,
            {
              left: origin.x - (layer?.x ?? 0),
              top: origin.y - leadingOffset(activeDrag) - (layer?.y ?? 0),
              width: activeDrag.cardWidth,
            },
            ghostStyle,
          ]}
        >
          {activeDrag.cards.map((card, index) => (
            <View
              key={card.id}
              style={{
                marginTop:
                  index === 0 ? 0 : -stackCardOffset(activeDrag.cardWidth, activeDrag.cardHeight),
              }}
            >
              <CardView
                card={{ ...card, selected: true }}
                width={activeDrag.cardWidth}
                height={activeDrag.cardHeight}
                disabled
                topStripHeight={
                  card.faceUp && index < activeDrag.cards.length - 1
                    ? tableauStripHeight(activeDrag.cardWidth)
                    : undefined
                }
              />
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ghost: {
    position: 'absolute',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
});
