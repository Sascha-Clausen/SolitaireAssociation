import { StyleSheet, Text, View } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import type { WasteCardViewModel, WastePileViewModel } from '../selectors/game-view-model';
import { DraggableCard } from '../drag/draggable-card';
import { useDrag } from '../drag/drag-context';
import { useWordTurn } from '../hooks/use-word-turn';
import { fitStripLabel } from '../layout/card-label';
import { wasteFanOffset, wasteStripFontSize, wasteStripWidth } from '../layout/card-layout';
import { WORD_TURN_MS, wordTurnGeometry } from '../layout/word-turn';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { CardEnter } from './card-enter';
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
  testID,
}: WastePileProps) {
  const styles = useThemedStyles(makeStyles);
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
            {wastePile.cards.map((card, index, cards) => (
              <WasteCard
                key={card.id}
                card={card}
                above={cards[index + 1]}
                marginRight={index === 0 ? 0 : -wasteFanOffset(cardWidth)}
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
  readonly marginRight: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
};

/**
 * One card of the fan. It holds the turn of its word above `CardEnter` and `DraggableCard`: the
 * drag wrapper comes and goes with the top position, which remounts everything inside it.
 */
function WasteCard({
  card,
  above,
  marginRight,
  cardWidth,
  cardHeight,
  onCardPress,
}: WasteCardProps) {
  const theme = useTheme();
  const splitScale = useCardSplitScale();
  const { isCarried, activeDrag, config } = useDrag();
  const carried = isCarried(card.id);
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
    wasteStripFontSize(wasteStripWidth(cardWidth)),
    theme.cardLabelWidths.word,
  );
  const { progress, turning } = useWordTurn(
    onFace,
    aboveReturning ? Math.min(WORD_TURN_MS, config.snapBackMs) : WORD_TURN_MS,
  );
  const wordTurn = turning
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
  const showStrip = !carried && (!onFace || turning);
  const content = (
    <CardView
      card={card}
      width={cardWidth}
      height={cardHeight}
      disabled={!card.isTop}
      onPress={card.isTop ? onCardPress : undefined}
      testID={`waste-card-${card.id}`}
      hidden={carried}
      labelHidden={!onFace && !turning}
      wordTurn={wordTurn}
    />
  );
  return (
    <View style={{ marginRight }}>
      {/* CardEnter sits outside the drag wrapper: the card under a taken top card turns
          draggable, and that must not remount it and replay its entrance. */}
      <CardEnter animate={card.isTop}>
        {card.draggable ? (
          <DraggableCard
            card={card}
            stackCards={[card]}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
          >
            {content}
          </DraggableCard>
        ) : (
          content
        )}
      </CardEnter>
      {showStrip ? (
        <WasteStrip
          cardId={card.id}
          label={card.label}
          cardWidth={cardWidth}
          cardHeight={cardHeight}
          length={stripLength}
          fontSize={stripFont}
          turn={wordTurn}
        />
      ) : null}
    </View>
  );
}

type WasteStripProps = {
  readonly cardId: CardId;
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
  cardId,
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
  const testID = `waste-strip-${cardId}`;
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
    empty: {
      alignSelf: 'flex-end',
    },
    row: {
      flexDirection: 'row-reverse',
      flexGrow: 1,
      alignItems: 'center',
    },
  });
