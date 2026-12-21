import { StyleSheet, Text, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import type { WasteCardViewModel, WastePileViewModel } from '../selectors/game-view-model';
import { DraggableCard } from '../drag/draggable-card';
import { useDrag } from '../drag/drag-context';
import { useWordTurn } from '../hooks/use-word-turn';
import { wasteFanOffset, wasteStripFontSize, wasteStripWidth } from '../layout/card-layout';
import { wordTurnGeometry } from '../layout/word-turn';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { CardEnter } from './card-enter';
import { CardView } from './card-view';
import { TurningStrip } from './word-turn-views';

/** How long the word of a waste card takes to turn, close to the default snap-back. */
const WORD_TURN_MS = 180;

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
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID ?? 'waste-pile'} style={styles.container}>
      {wastePile.isEmpty ? (
        <View
          style={[
            styles.empty,
            {
              width: cardWidth,
              height: cardHeight,
              borderRadius: theme.radii.md,
            },
          ]}
        />
      ) : (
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
  const { isCarried, activeDrag, config } = useDrag();
  const carried = isCarried(card.id);
  // The card above uncovers this one while it is dragged, until it snaps back.
  const aboveCarried = above !== undefined && isCarried(above.id);
  const aboveReturning = aboveCarried && activeDrag?.phase === 'returning';
  const uncovered = aboveCarried && !aboveReturning;
  const onFace = card.isTop || !card.faceUp || uncovered;
  const { progress, turning } = useWordTurn(
    onFace,
    aboveReturning ? Math.min(WORD_TURN_MS, config.snapBackMs) : WORD_TURN_MS,
  );
  const geometry = turning
    ? wordTurnGeometry({
        label: card.label,
        kind: card.kind,
        cardWidth,
        widths: theme.cardLabelWidths,
      })
    : null;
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
      faceTurn={
        geometry
          ? { progress, offsetX: geometry.offsetX, faceScale: geometry.faceScale }
          : undefined
      }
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
          turn={
            geometry
              ? { progress, offsetX: geometry.offsetX, stripScale: geometry.stripScale }
              : undefined
          }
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
  readonly turn?: {
    readonly progress: SharedValue<number>;
    readonly offsetX: number;
    readonly stripScale: number;
  };
};

/**
 * The word of a covered waste card, written down its visible right-hand strip and turned 90
 * degrees clockwise. The band is laid out horizontally, centred on the strip, then rotated about
 * its centre. The covered face below it leaves its word out.
 */
function WasteStrip({ cardId, label, cardWidth, cardHeight, turn }: WasteStripProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const stripWidth = wasteStripWidth(cardWidth);
  const inset = cardRadius(cardWidth, theme);
  const length = cardHeight - inset * 2;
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
      minimumFontScale={0.8}
      ellipsizeMode="tail"
      style={[styles.stripLabel, { fontSize: wasteStripFontSize(stripWidth) }]}
    >
      {label}
    </Text>
  );
  if (turn) {
    return (
      <TurningStrip testID={testID} style={bandStyle} {...turn}>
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
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: theme.colors.emptySlotBorder,
      backgroundColor: theme.colors.emptySlotFill,
    },
    row: {
      flexDirection: 'row-reverse',
      flexGrow: 1,
      alignItems: 'center',
    },
  });
