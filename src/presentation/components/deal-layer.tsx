import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { ViewRef } from '../drag/drag-context';
import type { Rect } from '../drag/drop-zones';
import {
  DEAL_MS,
  DECK_MOVE_MS,
  dealSchedule,
  flightProgress,
  flipScale,
} from '../layout/deal-timing';
import { SHUFFLE_CARDS, shuffleCardCastsShadow, shufflePose } from '../layout/shuffle-pose';
import type { CardViewModel, TableauColumnViewModel } from '../selectors/game-view-model';
import { CardBack } from './card-back';
import { CardShadowProvider } from './card-shadow-context';
import { useTableauStrip } from './tableau-strip-context';
import { useCardRects } from './card-rects';
import { CardView } from './card-view';

export type DealLayerProps = {
  readonly columns: readonly TableauColumnViewModel[];
  readonly cardWidth: number;
  readonly cardHeight: number;
  /** The draw pile, where the cards come from. */
  readonly pileRef: ViewRef;
  /** True after a shuffle: the deck starts in the centre and moves to the pile first. */
  readonly fromCentre?: boolean;
  /** Where in a round the shuffle stopped, so its deck is taken over without a jump. */
  readonly shuffleRound: SharedValue<number>;
  /** The deal has ended, or nothing could be measured. */
  readonly onDealt: () => void;
};

type Point = { readonly x: number; readonly y: number };

type Ghost = {
  readonly card: CardViewModel;
  readonly to: Point;
  readonly startMs: number;
  readonly isTop: boolean;
};

type Plan = {
  readonly from: Point;
  /** Where the deck of a shuffle rests: the centre of the layer. */
  readonly centre: Point;
  readonly ghosts: readonly Ghost[];
  readonly flipStartMs: number;
};

/** 0 to 1 over the deck's way to the draw pile, with an ease-out cubic. */
function deckProgress(clockMs: number): number {
  'worklet';
  const linear = Math.min(1, Math.max(0, clockMs / DECK_MOVE_MS));
  return 1 - (1 - linear) ** 3;
}

const originIn = (rect: Rect, layer: Rect): Point => ({ x: rect.x - layer.x, y: rect.y - layer.y });

/**
 * An overlay that deals copies of the tableau cards from the draw pile while the real cards are
 * hidden below it. One clock drives every card. It never takes a touch.
 */
export function DealLayer(props: DealLayerProps) {
  const { cardWidth, cardHeight, fromCentre = false } = props;
  const layerRef: ViewRef = useRef(null);
  const rects = useCardRects();
  // The cards as they were when the deal started.
  const [columns] = useState(props.columns);
  const onDealt = useRef(props.onDealt);
  const clock = useSharedValue(0);
  const [plan, setPlan] = useState<Plan | null>(null);

  useEffect(() => {
    onDealt.current = props.onDealt;
  }, [props.onDealt]);

  useEffect(() => {
    let current = true;
    const end = () => onDealt.current();
    const schedule = dealSchedule(
      columns.map((column) => column.cards.length),
      fromCentre,
    );
    const cards = schedule.flights.map(
      ({ columnIndex, rowIndex }) => columns[columnIndex].cards[rowIndex],
    );
    void Promise.all([
      rects.measureView(layerRef),
      rects.measureView(props.pileRef),
      ...cards.map((card) => rects.measure(card.id)),
    ]).then(([layer, pile, ...targets]) => {
      if (!current) {
        return;
      }
      if (layer === null || pile === null || targets.some((target) => target === null)) {
        end();
        return;
      }
      setPlan({
        from: originIn(pile, layer),
        centre: { x: (layer.width - cardWidth) / 2, y: (layer.height - cardHeight) / 2 },
        flipStartMs: schedule.flipStartMs,
        ghosts: schedule.flights.map(({ columnIndex, rowIndex, startMs }, index) => ({
          card: cards[index],
          to: originIn(targets[index] as Rect, layer),
          startMs,
          isTop: rowIndex === columns[columnIndex].cards.length - 1,
        })),
      });
      clock.set(
        withTiming(
          DEAL_MS,
          { duration: DEAL_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never },
          (finished) => {
            'worklet';
            if (finished) scheduleOnRN(end);
          },
        ),
      );
    });
    return () => {
      current = false;
    };
    // Measured once, when the deal starts.
  }, [columns, rects, props.pileRef, clock, fromCentre, cardWidth, cardHeight]);

  return (
    <View
      ref={layerRef}
      testID="deal-layer"
      collapsable={false}
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      {fromCentre ? (
        <DealDeck
          plan={plan}
          clock={clock}
          round={props.shuffleRound}
          cardWidth={cardWidth}
          cardHeight={cardHeight}
        />
      ) : null}
      {plan?.ghosts.map((ghost) => (
        <DealGhost
          key={ghost.card.id}
          ghost={ghost}
          from={plan.from}
          flipStartMs={plan.flipStartMs}
          clock={clock}
          cardWidth={cardWidth}
          cardHeight={cardHeight}
        />
      ))}
    </View>
  );
}

/**
 * The deck a shuffle leaves in the centre. It is there from the first frame, also while the cards
 * are measured, so nothing flickers; then it closes on its way to the draw pile and stays there.
 */
function DealDeck({
  plan,
  clock,
  round,
  cardWidth,
  cardHeight,
}: {
  readonly plan: Plan | null;
  readonly clock: SharedValue<number>;
  readonly round: SharedValue<number>;
  readonly cardWidth: number;
  readonly cardHeight: number;
}) {
  const x = plan ? plan.from.x - plan.centre.x : 0;
  const y = plan ? plan.from.y - plan.centre.y : 0;
  const style = useAnimatedStyle(() => {
    const progress = deckProgress(clock.get());
    return { transform: [{ translateX: x * progress }, { translateY: y * progress }] };
  });

  return (
    <View style={styles.centred}>
      <Animated.View testID="deal-deck" style={[{ width: cardWidth, height: cardHeight }, style]}>
        {Array.from({ length: SHUFFLE_CARDS }, (_, index) => (
          <DeckCard
            key={index}
            index={index}
            clock={clock}
            round={round}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
          />
        ))}
      </Animated.View>
    </View>
  );
}

/** One card of the deck: it starts in the pose the shuffle left it in and slides under the others. */
function DeckCard({
  index,
  clock,
  round,
  cardWidth,
  cardHeight,
}: {
  readonly index: number;
  readonly clock: SharedValue<number>;
  readonly round: SharedValue<number>;
  readonly cardWidth: number;
  readonly cardHeight: number;
}) {
  const style = useAnimatedStyle(() => {
    const open = 1 - deckProgress(clock.get());
    const { translateX, rotate } = shufflePose(round.get(), index, cardWidth);
    return { transform: [{ translateX: translateX * open }, { rotate: `${rotate * open}deg` }] };
  });

  return (
    <Animated.View testID={`deal-deck-card-${index}`} style={[styles.ghost, style]}>
      <CardShadowProvider casts={shuffleCardCastsShadow(index)}>
        <CardBack width={cardWidth} height={cardHeight} />
      </CardShadowProvider>
    </Animated.View>
  );
}

function DealGhost({
  ghost,
  from,
  flipStartMs,
  clock,
  cardWidth,
  cardHeight,
}: {
  readonly ghost: Ghost;
  readonly from: Point;
  readonly flipStartMs: number;
  readonly clock: SharedValue<number>;
  readonly cardWidth: number;
  readonly cardHeight: number;
}) {
  const { card, to, startMs, isTop } = ghost;
  const stripHeight = useTableauStrip(cardWidth);
  const flightStyle = useAnimatedStyle(() => {
    const progress = flightProgress(clock.get(), startMs);
    return {
      opacity: clock.get() >= startMs ? 1 : 0,
      transform: [
        { translateX: from.x + (to.x - from.x) * progress },
        { translateY: from.y + (to.y - from.y) * progress },
      ],
    };
  });
  const backStyle = useAnimatedStyle(() => {
    const { back } = flipScale(clock.get(), flipStartMs);
    return { opacity: back > 0 ? 1 : 0, transform: [{ scaleX: back }] };
  });
  const faceStyle = useAnimatedStyle(() => {
    const { face } = flipScale(clock.get(), flipStartMs);
    return { opacity: face > 0 ? 1 : 0, transform: [{ scaleX: face }] };
  });
  const view = (
    <CardView
      card={card}
      width={cardWidth}
      height={cardHeight}
      disabled
      testID={`deal-face-${card.id}`}
      topStripHeight={card.faceUp && !isTop ? stripHeight : undefined}
    />
  );

  return (
    <Animated.View testID={`deal-card-${card.id}`} style={[styles.ghost, flightStyle]}>
      {card.faceUp && isTop ? (
        <>
          <Animated.View testID={`deal-back-${card.id}`} style={backStyle}>
            <CardBack width={cardWidth} height={cardHeight} />
          </Animated.View>
          <Animated.View testID={`deal-front-${card.id}`} style={[styles.front, faceStyle]}>
            {view}
          </Animated.View>
        </>
      ) : (
        view
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ghost: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  centred: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  front: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
