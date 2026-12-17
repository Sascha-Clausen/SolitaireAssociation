import { StyleSheet, Text, View } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import type { WasteCardViewModel, WastePileViewModel } from '../selectors/game-view-model';
import { DraggableCard } from '../drag/draggable-card';
import { useDrag } from '../drag/drag-context';
import { wasteFanOffset, wasteStripFontSize, wasteStripWidth } from '../layout/card-layout';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { strings } from '../strings';
import { CardEnter } from './card-enter';
import { CardView } from './card-view';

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
  const { isCarried } = useDrag();
  const stripWidth = wasteStripWidth(cardWidth);
  return (
    <View testID={testID ?? 'waste-pile'} style={styles.container}>
      {wastePile.isEmpty ? (
        <View
          accessible
          accessibilityLabel={strings.game.emptyWaste}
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
          {wastePile.cards.map((card, index, cards) => {
            const above = cards[index + 1];
            // The card above uncovers this one while it is dragged, so the strip would repeat the word.
            const showStrip = !card.isTop && card.faceUp && !(above && isCarried(above.id));
            const content = (
              <CardView
                card={card}
                width={cardWidth}
                height={cardHeight}
                disabled={!card.isTop}
                onPress={card.isTop ? onCardPress : undefined}
                testID={`waste-card-${card.id}`}
                hidden={isCarried(card.id)}
                labelHidden={showStrip}
              />
            );
            return (
              <View
                key={card.id}
                style={{ marginRight: index === 0 ? 0 : -wasteFanOffset(cardWidth) }}
              >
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
                    kind={card.kind}
                    cardWidth={cardWidth}
                    cardHeight={cardHeight}
                    stripWidth={stripWidth}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

type WasteStripProps = {
  readonly cardId: CardId;
  readonly label: string;
  readonly kind: WasteCardViewModel['kind'];
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly stripWidth: number;
};

/**
 * The word of a covered waste card, written down its visible right-hand strip and turned 90
 * degrees clockwise. The band is laid out horizontally, centred on the strip, then rotated about
 * its centre. It is painted in the card's face colour so the covered horizontal word does not show
 * through. A screen reader ignores it: the card itself already carries the label.
 */
function WasteStrip({ cardId, label, kind, cardWidth, cardHeight, stripWidth }: WasteStripProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const inset = cardRadius(cardWidth, theme);
  const length = cardHeight - inset * 2;
  const thickness = stripWidth - 2;
  return (
    <View
      testID={`waste-strip-${cardId}`}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.strip,
        {
          width: length,
          height: thickness,
          left: cardWidth - stripWidth / 2 - length / 2,
          top: cardHeight / 2 - thickness / 2,
          backgroundColor: kind === 'category' ? theme.colors.categoryCard : theme.colors.cardFace,
          transform: [{ rotate: '90deg' }],
        },
      ]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        ellipsizeMode="tail"
        style={[styles.stripLabel, { fontSize: wasteStripFontSize(stripWidth) }]}
      >
        {label}
      </Text>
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
