import { ScrollView, StyleSheet, View } from 'react-native';
import { useDrag, type ScrollRef } from '../drag/drag-context';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { spacing } from '../theme';
import { FoundationSlotView } from './foundation-slot-view';

export type FoundationProps = {
  readonly slots: readonly FoundationSlotViewModel[];
  readonly boardWidth: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onSlotPress?: (slotIndex: number) => void;
  readonly scrollRef?: ScrollRef;
};

const slotGap = spacing.sm;

/**
 * The foundation row. Slots share the available width evenly, so three slots stay usable on
 * every iPhone size.
 */
export function Foundation({
  slots,
  boardWidth,
  cardWidth,
  cardHeight,
  onSlotPress,
  scrollRef,
}: FoundationProps) {
  const { isDragging } = useDrag();
  const slotWidth = Math.max(
    48,
    Math.floor((boardWidth - slotGap * Math.max(0, slots.length - 1)) / Math.max(1, slots.length)),
  );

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
            slotWidth={slotWidth}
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
    gap: slotGap,
    minWidth: '100%',
  },
});
