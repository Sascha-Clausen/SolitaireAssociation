import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { ViewRef } from '../drag/drag-context';
import type { Rect } from '../drag/drop-zones';
import { flightPose } from '../layout/card-motion-pose';
import { runCardCastsShadow } from '../layout/run-fold';
import type { CardTravel } from '../models/card-travel';
import type { CardViewModel } from '../selectors/game-view-model';
import { CardBack } from './card-back';
import { CardShadowProvider } from './card-shadow-context';
import { useTableauStrip } from './tableau-strip-context';
import { CardFlip } from './card-flip';
import { useBoardPlaces } from './card-rects';
import { CardView } from './card-view';

/** A planned flight with what the layer needs to draw it. */
export type ActiveTravel = CardTravel & {
  /** The faces of `cardIds`, bottom to top. */
  readonly cards: readonly CardViewModel[];
  /** Where the bottom card was, measured before the board moved it. */
  readonly fromRect: Rect;
  /** The draw pile holds no card besides the flying ones. */
  readonly pileWasEmpty: boolean;
};

export type CardTravelLayerProps = {
  readonly travels: readonly ActiveTravel[];
  readonly cardWidth: number;
  readonly cardHeight: number;
  /** A flight ended, or could not start; the owner drops it. */
  readonly onTravelDone: (id: number) => void;
};

/** An overlay above the board that draws the flying cards. It takes no touches. */
export function CardTravelLayer({ travels, ...props }: CardTravelLayerProps) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {travels.map((travel) => (
        <TravelView key={travel.id} travel={travel} {...props} />
      ))}
    </View>
  );
}

type Point = { readonly x: number; readonly y: number };
type Path = { readonly from: Point; readonly to: Point };

type TravelViewProps = Omit<CardTravelLayerProps, 'travels'> & {
  readonly travel: ActiveTravel;
};

/** Measures where a flight goes, and draws it once that is known. */
function TravelView({ travel, onTravelDone, ...size }: TravelViewProps) {
  const places = useBoardPlaces();
  // Its own view, not the layer's: React attaches a parent's ref only after this layout effect.
  const layerRef: ViewRef = useRef(null);
  const [path, setPath] = useState<Path | null>(null);
  const done = useRef(onTravelDone);
  useEffect(() => {
    done.current = onTravelDone;
  }, [onTravelDone]);

  // Before the first paint, so no frame shows the board without the flying cards.
  useLayoutEffect(() => {
    const layer = places.measureViewNow(layerRef);
    const target = places.measureNow(travel.to);
    if (layer === null || target === null) {
      done.current(travel.id);
      return;
    }
    const inLayer = (rect: Rect) => ({ x: rect.x - layer.x, y: rect.y - layer.y });
    // Measuring before the paint is what layout effects are for.
    setPath({ from: inLayer(travel.fromRect), to: inLayer(target) });
  }, [travel, places]);

  return (
    <View ref={layerRef} collapsable={false} style={StyleSheet.absoluteFill}>
      {path === null ? null : (
        <Flight travel={travel} path={path} onTravelDone={onTravelDone} {...size} />
      )}
    </View>
  );
}

/**
 * The flying cards. It mounts with its path, because Reanimated draws the first frame with the
 * style of the first render.
 */
function Flight({
  travel,
  path: { from, to },
  cardWidth,
  cardHeight,
  onTravelDone,
}: TravelViewProps & { readonly path: Path }) {
  const progress = useSharedValue(0);
  const stripHeight = useTableauStrip(cardWidth);
  const done = useRef(onTravelDone);
  useEffect(() => {
    done.current = onTravelDone;
  }, [onTravelDone]);

  useEffect(() => {
    const finish = () => done.current(travel.id);
    progress.set(
      withDelay(
        travel.delayMs,
        // The flight always plays (ADR-0025).
        withTiming(
          1,
          {
            duration: travel.durationMs,
            easing: Easing.out(Easing.cubic),
            reduceMotion: ReduceMotion.Never,
          },
          (finished) => {
            'worklet';
            if (finished) scheduleOnRN(finish);
          },
        ),
        ReduceMotion.Never,
      ),
    );
  }, [travel, progress]);

  const { landing } = travel;
  const flightStyle = useAnimatedStyle(() => {
    const p = progress.get();
    const { opacity, scale } = flightPose(p, landing);
    return {
      opacity,
      transform: [
        { translateX: from.x + (to.x - from.x) * p },
        { translateY: from.y + (to.y - from.y) * p },
        { scale },
      ],
    };
  });

  // A column spreads a stack over its strips; a slot and the draw pile hold it as one card.
  const spreadOf = (kind: ActiveTravel['to']['kind']) => (kind === 'card' ? 1 : 0);
  const pile = travel.to.kind === 'drawPile' ? to : from;
  return (
    <>
      <Animated.View
        testID={`card-travel-${travel.cardIds[0]}`}
        style={[styles.flight, { width: cardWidth, height: cardHeight }, flightStyle]}
      >
        {travel.cards.map((card, index) => (
          <StackedCard
            key={card.id}
            card={card}
            covered={index < travel.cards.length - 1}
            castsShadow={runCardCastsShadow(index, travel.cards.length)}
            turn={travel.turn}
            offset={index * stripHeight}
            fromSpread={spreadOf(travel.from.kind)}
            toSpread={spreadOf(travel.to.kind)}
            progress={progress}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
          />
        ))}
      </Animated.View>
      {travel.under && !travel.pileWasEmpty ? (
        // The pile's top card again, above the flying card, so that slides underneath it.
        <View
          testID="card-travel-pile-cover"
          style={[styles.flight, { transform: [{ translateX: pile.x }, { translateY: pile.y }] }]}
        >
          <CardBack width={cardWidth} height={cardHeight} />
        </View>
      ) : null}
    </>
  );
}

type StackedCardProps = {
  readonly card: CardViewModel;
  /** Another card of the stack lies on top, so the word is in the strip, as in a column. */
  readonly covered: boolean;
  readonly castsShadow: boolean;
  readonly turn: ActiveTravel['turn'];
  /** How far down the card lies in a column. */
  readonly offset: number;
  readonly fromSpread: number;
  readonly toSpread: number;
  readonly progress: SharedValue<number>;
  readonly cardWidth: number;
  readonly cardHeight: number;
};

function StackedCard({
  card,
  covered,
  castsShadow,
  turn,
  offset,
  fromSpread,
  toSpread,
  progress,
  cardWidth,
  cardHeight,
}: StackedCardProps) {
  const stripHeight = useTableauStrip(cardWidth);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: offset * (fromSpread + (toSpread - fromSpread) * progress.get()) }],
  }));
  const face = (
    <CardView
      card={card}
      width={cardWidth}
      height={cardHeight}
      disabled
      topStripHeight={covered ? stripHeight : undefined}
      testID={`travel-card-${card.id}`}
    />
  );
  return (
    <Animated.View style={[styles.flight, style]}>
      <CardShadowProvider casts={castsShadow}>
        {turn === 'none' ? (
          face
        ) : (
          <CardFlip
            progress={progress}
            reversed={turn === 'toBack'}
            cardWidth={cardWidth}
            back={<CardBack width={cardWidth} height={cardHeight} />}
            face={face}
          />
        )}
      </CardShadowProvider>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flight: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
