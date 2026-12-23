import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { JoinAnimation } from '@/presentation/options/presentation-options';
import type { CardId } from '@/domain/value-objects/card-id';
import { usePulse } from './foundation-motion/slot-animation';
import { DraggableCard } from '../drag/draggable-card';
import { useDrag, type ViewRef } from '../drag/drag-context';
import { useLandingSpread } from '../drag/use-landing-spread';
import { useDropZone } from '../drag/use-drop-zone';
import { useWordTurn } from '../hooks/use-word-turn';
import { stackCardOffset, stackCardStep, tableauStripHeight } from '../layout/card-layout';
import { tableauWordTurnGeometry, WORD_TURN_MS } from '../layout/word-turn';
import type { CardViewModel, TableauColumnViewModel } from '../selectors/game-view-model';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { CardEnter } from './card-enter';
import { useCardRects } from './card-rects';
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
  /** Counts restarts; a new value shows every word at rest. */
  readonly dealKey?: number;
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
  dealKey = 0,
}: TableauColumnViewProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const progress = usePulse(column.pulseKey, joinAnimation === 'glow' ? GLOW_MS : DIP_MS);
  const dropRef = useDropZone(
    { kind: 'tableau', columnIndex: column.columnIndex },
    {
      clipRef,
      extendToClipBottom: true,
      legal: column.validDestination,
      empty: column.isEmpty,
    },
  );

  if (column.isEmpty) {
    return (
      <Pressable
        ref={dropRef}
        testID={testID ?? `tableau-column-${column.columnIndex}`}
        disabled={!onColumnPress}
        onPress={onColumnPress ? () => onColumnPress(column.columnIndex) : undefined}
        style={[
          styles.empty,
          { width: cardWidth, height: cardHeight, borderRadius: theme.radii.md },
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
        const landedIndex = column.pulseCardIds.indexOf(card.id);
        return (
          <TableauCard
            key={card.id}
            card={card}
            above={column.cards[index + 1]}
            // The whole stack this card drags, bottom to top: it starts at the run's lowest card.
            run={column.cards.filter((candidate) => card.dragStackCardIds.includes(candidate.id))}
            first={index === 0}
            progress={progress}
            joinAnimation={joinAnimation}
            landed={landedIndex >= 0}
            runOffset={
              (landedIndex - (column.pulseCardIds.length - 1) / 2) * stackCardStep(cardWidth)
            }
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            onCardPress={onCardPress}
            dealKey={dealKey}
          />
        );
      })}
    </View>
  );
}

type TableauCardProps = {
  readonly card: CardViewModel;
  /** The next card in the column, which covers this one. */
  readonly above?: CardViewModel;
  readonly run: readonly CardViewModel[];
  readonly first: boolean;
  /** The column's pulse progress, shared by every card of the column. */
  readonly progress: ComponentProps<typeof LandedCardPulse>['progress'];
  readonly joinAnimation: JoinAnimation;
  /** True while this card takes part in the pulse. */
  readonly landed: boolean;
  readonly runOffset: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly dealKey: number;
};

/**
 * One card of a column. It holds the slide of its word above `DraggableCard`: the drag wrapper
 * comes and goes with the game status, which remounts everything inside it.
 */
function TableauCard({
  card,
  above,
  run,
  first,
  progress,
  joinAnimation,
  landed,
  runOffset,
  cardWidth,
  cardHeight,
  onCardPress,
  dealKey,
}: TableauCardProps) {
  const theme = useTheme();
  const { isCarried, isLanded, activeDrag } = useDrag();
  const cardRects = useCardRects();
  const carried = isCarried(card.id);
  const spreadStyle = useLandingSpread(card.id, cardWidth);
  // The card above is still in the player's hand: not landed, not flying, not snapping back. A
  // carried card keeps its word in its strip, under the cards carried with it.
  const aboveInHand =
    above !== undefined && !carried && isCarried(above.id) && activeDrag?.phase === 'dragging';
  const onFace = !card.faceUp || above === undefined || aboveInHand;
  const { progress: turnProgress, turning } = useWordTurn(onFace, WORD_TURN_MS, dealKey);
  // Nothing can be placed on a category card, so only a word card slides its word.
  const wordTurn =
    turning && card.faceUp && card.kind === 'word'
      ? {
          progress: turnProgress,
          ...tableauWordTurnGeometry({
            label: card.label,
            cardWidth,
            cardHeight,
            faceWidths: theme.cardLabelWidths.word,
          }),
        }
      : undefined;
  const content = (
    // Every card keeps the same wrappers, so a spread or pulse that ends never remounts the card.
    <Animated.View testID={`landing-spread-${card.id}`} style={spreadStyle}>
      <LandedCardPulse
        progress={progress}
        joinAnimation={joinAnimation}
        active={landed}
        runOffset={runOffset}
        radius={theme.radii.md}
      >
        <CardEnter animate={!isLanded(card.id)}>
          <CardView
            card={card}
            width={cardWidth}
            height={cardHeight}
            disabled={!card.faceUp && !card.locked}
            onPress={onCardPress}
            testID={`tableau-card-${card.id}`}
            hidden={carried}
            topStripHeight={!onFace || wordTurn ? tableauStripHeight(cardWidth) : undefined}
            wordTurn={wordTurn}
          />
        </CardEnter>
      </LandedCardPulse>
    </Animated.View>
  );
  return (
    <View
      ref={cardRects.register(card.id)}
      collapsable={false}
      style={{ marginTop: first ? 0 : -stackCardOffset(cardWidth, cardHeight) }}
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
