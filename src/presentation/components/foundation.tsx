import { ScrollView, StyleSheet, View } from 'react-native';
import { cardLayout } from '../layout/card-layout';
import { useDrag, type ScrollRef } from '../drag/drag-context';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { FoundationSlotView } from './foundation-slot-view';

export type FoundationProps = {
  readonly slots: readonly FoundationSlotViewModel[];
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onSlotPress?: (slotIndex: number) => void;
  readonly scrollRef?: ScrollRef;
};

/**
 * The foundation row. Every slot is exactly one card in size and the row is left-aligned, so the
 * slots line up with the tableau columns below.
 */
export function Foundation({
  slots,
  cardWidth,
  cardHeight,
  onSlotPress,
  scrollRef,
}: FoundationProps) {
  const { isDragging } = useDrag();

  return (
    <View>
      <ScrollView
        ref={scrollRef}
        testID="foundation-scroll"
        scrollEnabled={!isDragging}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {slots.map((slot) => (
          <FoundationSlotView
            key={slot.slotIndex}
            slot={slot}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            onPress={onSlotPress}
            clipRef={scrollRef}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: cardLayout.columnGap,
    minWidth: '100%',
  },
});
