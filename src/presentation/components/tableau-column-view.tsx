import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { JoinAnimation } from '@/application/options/app-options';
import type { CardId } from '@/domain/value-objects/card-id';
import { usePulse } from './foundation-motion/slot-animation';
import { DraggableCard } from '../drag/draggable-card';
import { useDrag, type ViewRef } from '../drag/drag-context';
import { useDropZone } from '../drag/use-drop-zone';
import { stackCardOffset, stackCardStep, tableauStripHeight } from '../layout/card-layout';
import type { TableauColumnViewModel } from '../selectors/game-view-model';
import { strings } from '../strings';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { CardEnter } from './card-enter';
import { CardView } from './card-view';
import { DIP_MS, GLOW_MS } from './foundation-motion/pulse';
import { LandedCardPulse } from './landed-card-pulse';

export type TableauColumnViewProps = {
  readonly column: TableauColumnViewModel;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly onColumnPress?: (columnIndex: number) => void;
  readonly testID?: string;
  /** The scroll view that clips this column; drops outside it do not count. */
  readonly clipRef?: ViewRef;
  /** The style of the small pulse on cards that land here (the Word joins category option). */
  readonly joinAnimation?: JoinAnimation;
};

/**
 * One tableau column. Cards overlap from bottom to top; the height grows with the column and
 * the board scrolls vertically when a column gets tall.
 */
export function TableauColumnView({
  column,
  cardWidth,
  cardHeight,
  onCardPress,
  onColumnPress,
  testID,
  clipRef,
  joinAnimation = 'dip',
}: TableauColumnViewProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { isCarried, isLanded } = useDrag();
  const offset = stackCardOffset(cardWidth, cardHeight);
  const stripHeight = tableauStripHeight(cardWidth);
  const progress = usePulse(column.pulseKey, joinAnimation === 'glow' ? GLOW_MS : DIP_MS);
  const dropRef = useDropZone(
    { kind: 'tableau', columnIndex: column.columnIndex },
    { clipRef, extendToClipBottom: true, legal: column.validDestination },
  );

  if (column.isEmpty) {
    return (
      <Pressable
        ref={dropRef}
        testID={testID ?? `tableau-column-${column.columnIndex}`}
        accessibilityLabel={`Empty tableau column ${column.columnIndex + 1}`}
        accessibilityRole={onColumnPress ? 'button' : undefined}
        accessibilityHint={column.validDestination ? strings.game.destinationHint : undefined}
        disabled={!onColumnPress}
        onPress={onColumnPress ? () => onColumnPress(column.columnIndex) : undefined}
        style={[
          styles.empty,
          { width: cardWidth, height: Math.round(cardHeight * 0.8), borderRadius: theme.radii.md },
        ]}
      >
        <Text style={styles.emptyText}>+</Text>
      </Pressable>
    );
  }

  return (
    <View
      ref={dropRef}
      testID={testID ?? `tableau-column-${column.columnIndex}`}
      style={{ width: cardWidth }}
    >
      {column.cards.map((card, index) => {
        // The whole stack this card drags, bottom to top: it starts at the run's lowest card.
        const run = column.cards.filter((candidate) =>
          card.dragStackCardIds.includes(candidate.id),
        );
        // A covered face-up card writes its word in its strip, unless the cards above are carried.
        const above = column.cards[index + 1];
        const showStrip = card.faceUp && above !== undefined && !isCarried(above.id);
        const cardView = (
          <CardEnter animate={!isLanded(card.id)}>
            <CardView
              card={card}
              width={cardWidth}
              height={cardHeight}
              disabled={!card.faceUp}
              onPress={onCardPress}
              testID={`tableau-card-${card.id}`}
              accessibilityHint={column.validDestination ? strings.game.destinationHint : undefined}
              hidden={isCarried(card.id)}
              topStripHeight={showStrip ? stripHeight : undefined}
            />
          </CardEnter>
        );
        // Every card keeps the same wrapper, so a pulse that ends never remounts the card.
        const landedIndex = column.pulseCardIds.indexOf(card.id);
        const content = (
          <LandedCardPulse
            progress={progress}
            joinAnimation={joinAnimation}
            active={landedIndex >= 0}
            runOffset={
              (landedIndex - (column.pulseCardIds.length - 1) / 2) * stackCardStep(cardWidth)
            }
            radius={theme.radii.md}
          >
            {cardView}
          </LandedCardPulse>
        );
        return (
          <View
            key={card.id}
            style={{
              marginTop: index === 0 ? 0 : -offset,
            }}
          >
            {card.draggable ? (
              <DraggableCard
                card={card}
                stackCards={run}
                grabIndex={run.indexOf(card)}
                cardWidth={cardWidth}
                cardHeight={cardHeight}
              >
                {content}
              </DraggableCard>
            ) : (
              content
            )}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    empty: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: theme.colors.emptySlotBorder,
      backgroundColor: theme.colors.emptySlotFill,
    },
    emptyText: {
      color: theme.colors.emptySlotMark,
      fontSize: 22,
      ...theme.fonts.bold,
    },
  });
