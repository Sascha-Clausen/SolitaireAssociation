import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import type { TableauColumnViewModel } from '../selectors/game-view-model';
import { useDrag, type ScrollRef } from '../drag/drag-context';
import { cardLayout } from '../layout/card-layout';
import { spacing, typography } from '../theme';
import { strings } from '../strings';
import { TableauColumnView } from './tableau-column-view';

export type TableauProps = {
  readonly columns: readonly TableauColumnViewModel[];
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly onColumnPress?: (columnIndex: number) => void;
  readonly scrollRef?: ScrollRef;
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
}: TableauProps) {
  const { isDragging } = useDrag();
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{strings.game.tableau}</Text>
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
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  heading: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: typography.caption.fontSize,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: cardLayout.columnGap,
    paddingBottom: spacing.sm,
    minWidth: '100%',
  },
});
