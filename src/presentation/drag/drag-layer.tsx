import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  Extrapolation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CardView } from '../components/card-view';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import { stackCardOffset, stackCardStep, tableauStripHeight } from '../layout/card-layout';
import { useDrag, type ActiveDrag, type ViewRef } from './drag-context';
import type { Rect } from './drop-zones';

/**
 * How far the ghost's top sits above the grabbed card: one tableau strip per card above the
 * grabbed card in the run, so the grabbed card stays under the finger.
 */
function leadingOffset(drag: ActiveDrag): number {
  return (drag.grabIndex ?? 0) * stackCardStep(drag.cardWidth);
}

/** Full-screen overlay that renders the carried cards above the board while dragging. */
export function DragLayer() {
  const { activeDrag, translationX, translationY, velocityX, measure, endReturn, config } =
    useDrag();
  const { snapBackMs, ghostScale, tiltDegrees, throwFlightMs } = config;
  const lift = useSharedValue(1);
  const bounce = useSharedValue(1);
  const spin = useSharedValue(0);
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

  const flight = activeDrag?.flight;

  useEffect(() => {
    if (!isActive) {
      translationX.set(0);
      translationY.set(0);
      velocityX.set(0);
      lift.set(1);
      bounce.set(1);
      spin.set(0);
      return;
    }
    if (phase === 'dragging') {
      lift.set(
        reducedMotion ? ghostScale : withSpring(ghostScale, { damping: 14, stiffness: 260 }),
      );
      return;
    }
    velocityX.set(reducedMotion ? 0 : withTiming(0, { duration: 120 }));
    if (phase === 'flying' && flight) {
      const sign = flight.x < 0 ? -1 : 1;
      spin.set(sign * tiltDegrees * 1.5);
      spin.set(withTiming(0, { duration: throwFlightMs, easing: Easing.out(Easing.cubic) }));
      translationX.set(
        withTiming(flight.x, { duration: throwFlightMs, easing: Easing.out(Easing.cubic) }),
      );
      translationY.set(
        withTiming(
          flight.y,
          { duration: throwFlightMs, easing: Easing.out(Easing.cubic) },
          (finished) => {
            'worklet';
            if (!finished) return;
            bounce.set(
              withSequence(
                withTiming(0.92, { duration: 70 }),
                withTiming(1, { duration: 110 }, (done) => {
                  'worklet';
                  if (done) scheduleOnRN(endReturn);
                }),
              ),
            );
          },
        ),
      );
      return;
    }
    if (phase !== 'returning') return;
    if (reducedMotion) {
      translationX.set(0);
      translationY.set(0);
      endReturn();
      return;
    }
    const easing = Easing.out(Easing.back(1.6));
    translationX.set(withTiming(0, { duration: snapBackMs, easing }));
    translationY.set(
      withTiming(0, { duration: snapBackMs, easing }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(endReturn);
      }),
    );
  }, [
    isActive,
    phase,
    flight,
    reducedMotion,
    translationX,
    translationY,
    velocityX,
    lift,
    bounce,
    spin,
    endReturn,
    snapBackMs,
    ghostScale,
    tiltDegrees,
    throwFlightMs,
  ]);

  const ghostStyle = useAnimatedStyle(() => {
    const tilt = reducedMotion
      ? 0
      : interpolate(
          velocityX.get(),
          [-2500, 2500],
          [-tiltDegrees, tiltDegrees],
          Extrapolation.CLAMP,
        ) + spin.get();
    return {
      transform: [
        { translateX: translationX.get() },
        { translateY: translationY.get() },
        { rotate: `${tilt}deg` },
        { scale: lift.get() * bounce.get() },
      ],
    };
  });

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
