import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  Extrapolation,
  ReduceMotion,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CardShadowProvider } from '../components/card-shadow-context';
import { CardView } from '../components/card-view';
import { useTableauStrip, useTableauStripOf } from '../components/tableau-strip-context';
import {
  closedCardOffset,
  closedRunCenterY,
  RUN_FOLD_MS,
  runCardCastsShadow,
} from '../layout/run-fold';
import type { CardViewModel } from '../selectors/game-view-model';
import { useDrag, type ActiveDrag, type ViewRef } from './drag-context';
import type { Rect } from './drop-zones';

/**
 * How far the ghost's top sits above the grabbed card: one tableau strip per card above the
 * grabbed card in the run, so the grabbed card stays under the finger.
 */
function leadingOffset(drag: ActiveDrag, stripHeight: number): number {
  return (drag.grabIndex ?? 0) * stripHeight;
}

/** Full-screen overlay that renders the carried cards above the board while dragging. */
export function DragLayer() {
  const { activeDrag, translationX, translationY, velocityX, measure, endReturn, config } =
    useDrag();
  const tableauStripOf = useTableauStripOf();
  const { snapBackMs, ghostScale, tiltDegrees, throwFlightMs, runSpacing } = config;
  const { spinDegrees, landingBounce, slowdown } = config;
  // Everything after a release runs this long.
  const flightMs = throwFlightMs * slowdown;
  const returnMs = snapBackMs * slowdown;
  // How far a dragged run is closed: 0 at full column spacing, 1 closed.
  const fold = useSharedValue(0);
  const lift = useSharedValue(1);
  const bounce = useSharedValue(1);
  const spin = useSharedValue(0);
  const layerRef: ViewRef = useRef(null);
  const [layer, setLayer] = useState<Rect | null>(null);
  const isActive = activeDrag !== null;
  const phase = activeDrag?.phase;
  const serial = activeDrag?.serial;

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
      // This drag may have cut off a flight.
      bounce.set(1);
      spin.set(0);
      lift.set(withSpring(ghostScale, { damping: 14, stiffness: 260 }));
      return;
    }
    velocityX.set(withTiming(0, { duration: 120 * slowdown }));
    if (phase === 'flying' && flight) {
      const sign = flight.x < 0 ? -1 : 1;
      spin.set(sign * spinDegrees);
      spin.set(withTiming(0, { duration: flightMs, easing: Easing.out(Easing.cubic) }));
      translationX.set(
        withTiming(flight.x, { duration: flightMs, easing: Easing.out(Easing.cubic) }),
      );
      translationY.set(
        withTiming(
          flight.y,
          { duration: flightMs, easing: Easing.out(Easing.cubic) },
          (finished) => {
            'worklet';
            if (!finished) return;
            bounce.set(
              withSequence(
                withTiming(1 - landingBounce, { duration: 70 * slowdown }),
                withTiming(1, { duration: 110 * slowdown }, (done) => {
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
    const easing = Easing.out(Easing.back(1.6));
    translationX.set(withTiming(0, { duration: returnMs, easing }));
    translationY.set(
      withTiming(0, { duration: returnMs, easing }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(endReturn);
      }),
    );
  }, [
    isActive,
    serial,
    phase,
    flight,
    translationX,
    translationY,
    velocityX,
    lift,
    bounce,
    spin,
    endReturn,
    returnMs,
    ghostScale,
    flightMs,
    spinDegrees,
    landingBounce,
    slowdown,
  ]);

  // The run has a ghost to animate only once its origin is measured.
  const isShown = activeDrag !== null && activeDrag.origin !== null;

  useEffect(() => {
    if (!isShown) {
      fold.set(0);
      return;
    }
    const easing = Easing.out(Easing.cubic);
    if (phase === 'dragging') {
      fold.set(withTiming(1, { duration: RUN_FOLD_MS, easing, reduceMotion: ReduceMotion.Never }));
      return;
    }
    // Opens together with the flight or the snap-back, without their overshoot.
    fold.set(withTiming(0, { duration: phase === 'flying' ? flightMs : returnMs, easing }));
  }, [isShown, phase, fold, flightMs, returnMs]);

  const ghostStyle = useAnimatedStyle(() => {
    const tilt =
      interpolate(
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
  const stripHeight = activeDrag ? tableauStripOf(activeDrag.cardWidth) : 0;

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
              top: origin.y - leadingOffset(activeDrag, stripHeight) - (layer?.y ?? 0),
              width: activeDrag.cardWidth,
              // Tilt and scale about the closed run; the layout box stays full height.
              transformOrigin: [
                '50%',
                closedRunCenterY(
                  activeDrag.cards.length,
                  activeDrag.grabIndex ?? 0,
                  stripHeight,
                  activeDrag.cardHeight,
                  runSpacing,
                ),
                0,
              ],
            },
            ghostStyle,
          ]}
        >
          {activeDrag.cards.map((card, index) => (
            <GhostCard
              key={card.id}
              card={card}
              index={index}
              covered={index < activeDrag.cards.length - 1}
              castsShadow={runCardCastsShadow(index, activeDrag.cards.length)}
              grabIndex={activeDrag.grabIndex ?? 0}
              cardWidth={activeDrag.cardWidth}
              cardHeight={activeDrag.cardHeight}
              runSpacing={runSpacing}
              fold={fold}
            />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

type GhostCardProps = {
  readonly card: CardViewModel;
  readonly index: number;
  /** True when a card of the run lies on top of this one. */
  readonly covered: boolean;
  readonly castsShadow: boolean;
  readonly grabIndex: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly runSpacing: number;
  readonly fold: SharedValue<number>;
};

/** One carried card: it keeps its full-spacing layout, and only a transform closes the run. */
function GhostCard({
  card,
  index,
  covered,
  castsShadow,
  grabIndex,
  cardWidth,
  cardHeight,
  runSpacing,
  fold,
}: GhostCardProps) {
  const stripHeight = useTableauStrip(cardWidth);
  const offset = closedCardOffset(index, grabIndex, stripHeight, runSpacing);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: offset * fold.get() }] }));
  const stripOpacity = useDerivedValue(() => (runSpacing < 1 ? 1 - fold.get() : 1));
  return (
    <Animated.View
      testID={`drag-ghost-card-${card.id}`}
      style={[{ marginTop: index === 0 ? 0 : stripHeight - cardHeight }, style]}
    >
      <CardShadowProvider casts={castsShadow}>
        <CardView
          card={{ ...card, selected: true }}
          width={cardWidth}
          height={cardHeight}
          disabled
          topStripHeight={card.faceUp && covered ? stripHeight : undefined}
          stripOpacity={covered ? stripOpacity : undefined}
        />
      </CardShadowProvider>
    </Animated.View>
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
