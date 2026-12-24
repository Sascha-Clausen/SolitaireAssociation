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
 * The tableau is a horizontal strip of columns, centred: cards sized for more foundation slots
 * than columns leave room on both sides.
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
    <View style={styles.frame}>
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

/** Room for a lifted card and its ring above and beside the outer columns. */
const LIFT_ROOM = 6;

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    // The scroll view clips its content, so it has room for the lifted selection around it.
    frame: {
      marginHorizontal: -LIFT_ROOM,
      marginTop: -LIFT_ROOM,
    },
    row: {
      paddingHorizontal: LIFT_ROOM,
      paddingTop: LIFT_ROOM,
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'center',
      gap: cardLayout.columnGap,
      paddingBottom: spacing.sm,
      minWidth: '100%',
    },
  });
