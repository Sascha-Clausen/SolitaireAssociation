import { ScrollView, StyleSheet, View } from 'react-native';
import type { JoinAnimation } from '@/presentation/options/presentation-options';
import type { CardId } from '@/domain/value-objects/card-id';
import type { TableauColumnViewModel } from '../selectors/game-view-model';
import { useDrag, type ScrollRef } from '../drag/drag-context';
import { cardLayout } from '../layout/card-layout';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { TableauColumnView } from './tableau-column-view';

export type TableauProps = {
  readonly columns: readonly TableauColumnViewModel[];
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly onColumnPress?: (columnIndex: number) => void;
  readonly scrollRef?: ScrollRef;
  readonly joinAnimation?: JoinAnimation;
  /** Counts restarts; a new value shows every word at rest. */
  readonly dealKey?: number;
};

/**
 * The tableau is a horizontal strip of columns. Seven-column levels can scroll sideways on the
 * smallest phones instead of squeezing the cards into unreadable slivers.
 */
export function Tableau({
  columns,
  cardWidth,
  cardHeight,
  onCardPress,
  onColumnPress,
  scrollRef,
  joinAnimation,
  dealKey,
}: TableauProps) {
  const styles = useThemedStyles(makeStyles);
  const { isDragging } = useDrag();
  return (
    <View>
      <ScrollView
        ref={scrollRef}
        testID="tableau-scroll"
        scrollEnabled={!isDragging}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {columns.map((column) => (
          <TableauColumnView
            key={column.columnIndex}
            column={column}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            onCardPress={onCardPress}
            onColumnPress={onColumnPress}
            clipRef={scrollRef}
            joinAnimation={joinAnimation}
            dealKey={dealKey}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: cardLayout.columnGap,
      paddingBottom: spacing.sm,
      minWidth: '100%',
    },
  });
