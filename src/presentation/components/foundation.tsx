import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { spacing, typography } from '../theme';
import { strings } from '../strings';
import { FoundationSlotView } from './foundation-slot-view';

export type FoundationProps = {
  readonly slots: readonly FoundationSlotViewModel[];
  readonly boardWidth: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onSlotPress?: (slotIndex: number) => void;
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
}: FoundationProps) {
  const slotWidth = Math.max(
    48,
    Math.floor((boardWidth - slotGap * Math.max(0, slots.length - 1)) / Math.max(1, slots.length)),
  );

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{strings.game.foundation}</Text>
      <ScrollView
        testID="foundation-scroll"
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
    gap: slotGap,
    minWidth: '100%',
  },
});
