import { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import type { WasteCardViewModel, WastePileViewModel } from '../selectors/game-view-model';
import { DraggableCard } from '../drag/draggable-card';
import { useDrag } from '../drag/drag-context';
import { useWasteFan } from '../hooks/use-waste-fan';
import { useWordTurn } from '../hooks/use-word-turn';
import { fitStripLabel } from '../layout/card-label';
import { wasteFanOffset, wasteStripFontSize, wasteStripWidth } from '../layout/card-layout';
import { drawTurnDistance } from '../layout/draw-turn';
import { WORD_TURN_MS, wordTurnGeometry } from '../layout/word-turn';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { CardDrawTurn } from './card-draw-turn';
import { CardEnter } from './card-enter';
import { useBoardEffects } from './board-effects-context';
import { CardMotion } from './card-motion';
import { useCardRects } from './card-rects';
import { useCardSplitScale } from './card-split-context';
import { CardView } from './card-view';
import { EmptyCardPlace } from './empty-card-place';
import { FadingCards } from './fading-cards';
import { TurningStrip, type CardWordTurn } from './word-turn-views';

export type WastePileProps = {
  readonly wastePile: WastePileViewModel;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
  /** The card just drawn: it turns over from the draw pile when it appears. */
  readonly drawnCardId?: CardId | null;
  /** The card flying back to the draw pile: the older cards close up again. */
  readonly undrawnCardId?: CardId | null;
  readonly testID?: string;
};

/**
 * The waste pile as a plain row fanned to the left, showing the newest three cards (the selector
 * caps the list). The oldest shown card sits beside the draw pile; each newer card is further
 * left and overlaps the one before it, so the newest (top) card is leftmost. Only the top card is
 * pressable; older cards are visible for context but inert.
 */
export function WastePile({
  wastePile,
  cardWidth,
  cardHeight,
  onCardPress,
  drawnCardId = null,
  undrawnCardId = null,
  testID,
}: WastePileProps) {
  const styles = useThemedStyles(makeStyles);
  const { leaving, slide, returned } = useWasteFan(wastePile, drawnCardId, undrawnCardId);
  // Making room comes from the left, closing up from the right.
  const sliding = slide?.interpolate({
    inputRange: [0, 1],
    outputRange: [(returned === null ? -1 : 1) * wasteStripWidth(cardWidth), 0],
  });
  const stays = (card: WasteCardViewModel) =>
    returned === null ? card === leaving || card.isTop : card.id === returned;
  const cards = leaving === null ? wastePile.cards : [leaving, ...wastePile.cards];
  return (
    <View testID={testID ?? 'waste-pile'} style={styles.container}>
      {wastePile.isEmpty ? (
        <EmptyCardPlace width={cardWidth} height={cardHeight} style={styles.empty} />
      ) : (
        <FadingCards
          region="other"
          placeholderSide="right"
          placeholder={<EmptyCardPlace width={cardWidth} height={cardHeight} />}
        >
          <View testID="waste-row" style={styles.row}>
            {cards.map((card, index) => (
              <WasteCard
                key={card.id}
                card={card}
                above={cards[index + 1]}
                place={wastePile.cards.indexOf(card)}
                leaving={card === leaving}
                overEmptyPlace={index === 0}
                drawn={card.id === drawnCardId}
                slideX={stays(card) ? undefined : sliding}
                cardWidth={cardWidth}
                cardHeight={cardHeight}
                onCardPress={onCardPress}
              />
            ))}
          </View>
        </FadingCards>
      )}
    </View>
  );
}

type WasteCardProps = {
  readonly card: WasteCardViewModel;
  /** The next newer card, which overlaps this one. */
  readonly above?: WasteCardViewModel;
  /** Where it lies in the fan: 0 is beside the draw pile. */
  readonly place: number;
  /** It was pushed out of the fan and only waits to be covered. */
  readonly leaving: boolean;
  /** No other card lies under it. */
  readonly overEmptyPlace: boolean;
  /** It was just drawn. Read once, at mount. */
  readonly drawn: boolean;
  /** How far left of its place it still is while it makes room. */
  readonly slideX?: Animated.AnimatedInterpolation<number>;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
};

/**
 * One card of the fan. It holds the turn of its word above `CardEnter` and `DraggableCard`: the
 * drag wrapper comes and goes with the top position, which remounts everything inside it. While a
 * drawn card turns over, the card itself waits invisibly at its place, so it can already be tapped
 * and dragged, and a copy turns.
 */
function WasteCard({
  card,
  above,
  place,
  leaving,
  overEmptyPlace,
  drawn,
  slideX,
  cardWidth,
  cardHeight,
  onCardPress,
}: WasteCardProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const splitScale = useCardSplitScale();
  const { isCarried, activeDrag, config } = useDrag();
  const cardRects = useCardRects();
  const flying = useBoardEffects().flyingCardIds.has(card.id);
  const carried = isCarried(card.id);
  const [turning, setTurning] = useState(drawn);
  if (turning && carried) {
    setTurning(false);
  }
  // The card above uncovers this one while it is dragged, until it snaps back.
  const aboveCarried = above !== undefined && isCarried(above.id);
  const aboveReturning = aboveCarried && activeDrag?.phase === 'returning';
  const uncovered = aboveCarried && !aboveReturning;
  const onFace = card.isTop || !card.faceUp || uncovered;
  const stripLength = cardHeight - cardRadius(cardWidth, theme) * 2;
  // The strip writes categories in the word font too.
  const stripFont = fitStripLabel(
    card.label,
    stripLength,
    wasteStripFontSize(cardWidth),
    theme.cardLabelWidths.word,
  );
  const { progress, turning: wordTurning } = useWordTurn(
    onFace,
    aboveReturning ? Math.min(WORD_TURN_MS, config.snapBackMs) : WORD_TURN_MS,
  );
  const wordTurn = wordTurning
    ? {
        progress,
        ...wordTurnGeometry({
          label: card.label,
          kind: card.kind,
          cardWidth,
          stripFont,
          widths: theme.cardLabelWidths,
          splitScale,
        }),
      }
    : undefined;
  // A carried card takes its word with it, also when it is grabbed in the middle of a turn.
  const showStrip = !carried && !flying && (!onFace || wordTurning);
  const content = (
    <CardMotion cardId={card.id}>
      <CardView
        card={card}
        width={cardWidth}
        height={cardHeight}
        disabled={!card.isTop}
        onPress={card.isTop ? onCardPress : undefined}
        testID={`waste-card-${card.id}`}
        hidden={carried}
        labelHidden={!onFace && !wordTurning}
        wordTurn={wordTurn}
      />
    </CardMotion>
  );
  const strip = (testID: string) =>
    showStrip ? (
      <WasteStrip
        testID={testID}
        label={card.label}
        cardWidth={cardWidth}
        cardHeight={cardHeight}
        length={stripLength}
        fontSize={stripFont}
        turn={wordTurn}
      />
    ) : null;
  return (
    <Animated.View
      testID={`waste-place-${card.id}`}
      style={[
        leaving ? styles.leaving : { marginRight: place === 0 ? 0 : -wasteFanOffset(cardWidth) },
        { transform: [{ translateX: slideX ?? 0 }] },
      ]}
    >
      {(turning || flying) && overEmptyPlace ? (
        <EmptyCardPlace width={cardWidth} height={cardHeight} style={styles.emptyPlace} />
      ) : null}
      <View
        ref={cardRects.register(card.id)}
        testID={`waste-seat-${card.id}`}
        collapsable={false}
        style={turning ? styles.waiting : undefined}
      >
        {/* CardEnter sits outside the drag wrapper: the card under a taken top card turns
            draggable, and that must not remount it and replay its entrance. */}
        <CardEnter animate={card.isTop && !drawn && !flying}>
          {card.draggable ? (
            <DraggableCard
              card={card}
              stackCards={[card]}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              // The older cards show one strip each to the right of the top card.
              homeWidth={cardWidth + place * wasteStripWidth(cardWidth)}
            >
              {content}
            </DraggableCard>
          ) : (
            content
          )}
        </CardEnter>
        {strip(`waste-strip-${card.id}`)}
      </View>
      {turning ? (
        <CardDrawTurn
          cardId={card.id}
          cardWidth={cardWidth}
          cardHeight={cardHeight}
          distance={drawTurnDistance(cardWidth, place)}
          onEnd={() => setTurning(false)}
        >
          <CardView
            card={card}
            width={cardWidth}
            height={cardHeight}
            disabled
            testID={`draw-turn-card-${card.id}`}
            labelHidden={!onFace && !wordTurning}
            wordTurn={wordTurn}
          />
          {strip(`draw-turn-strip-${card.id}`)}
        </CardDrawTurn>
      ) : null}
    </Animated.View>
  );
}

type WasteStripProps = {
  readonly testID: string;
  readonly label: string;
  readonly cardWidth: number;
  readonly cardHeight: number;
  /** The length of the band the word runs along. */
  readonly length: number;
  readonly fontSize: number;
  readonly turn?: CardWordTurn;
};

/**
 * The word of a covered waste card, written down its visible right-hand strip and turned 90
 * degrees clockwise. The band is laid out horizontally, centred on the strip, then rotated about
 * its centre. The covered face below it leaves its word out.
 */
function WasteStrip({
  testID,
  label,
  cardWidth,
  cardHeight,
  length,
  fontSize,
  turn,
}: WasteStripProps) {
  const styles = useThemedStyles(makeStyles);
  const stripWidth = wasteStripWidth(cardWidth);
  const thickness = stripWidth - 2;
  const bandStyle = [
    styles.strip,
    {
      width: length,
      height: thickness,
      left: cardWidth - stripWidth / 2 - length / 2,
      top: cardHeight / 2 - thickness / 2,
    },
  ];
  const word = (
    <Text
      numberOfLines={1}
      allowFontScaling={false}
      adjustsFontSizeToFit
      ellipsizeMode="tail"
      style={[styles.stripLabel, { fontSize }]}
    >
      {label}
    </Text>
  );
  if (turn) {
    return (
      <TurningStrip testID={testID} style={bandStyle} turn={turn}>
        {word}
      </TurningStrip>
    );
  }
  return (
    <View testID={testID} pointerEvents="none" style={[bandStyle, styles.atRest]}>
      {word}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    strip: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    atRest: {
      transform: [{ rotate: '90deg' }],
    },
    stripLabel: {
      color: theme.colors.cardText,
      ...theme.fonts.medium,
      textAlign: 'center',
    },
    container: {
      flexShrink: 1,
    },
    leaving: {
      position: 'absolute',
      right: 0,
    },
    emptyPlace: {
      position: 'absolute',
    },
    waiting: {
      opacity: 0,
    },
    empty: {
      alignSelf: 'flex-end',
    },
    row: {
      flexDirection: 'row-reverse',
      flexGrow: 1,
      alignItems: 'center',
    },
  });
