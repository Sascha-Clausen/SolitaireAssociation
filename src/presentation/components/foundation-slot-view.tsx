import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ViewRef } from '../drag/drag-context';
import { useDropZone } from '../drag/use-drop-zone';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { colors, radii, spacing } from '../theme';
import { CategoryCardView } from './category-card-view';
import { strings } from '../strings';

export type FoundationSlotViewProps = {
  readonly slot: FoundationSlotViewModel;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onPress?: (slotIndex: number) => void;
  readonly testID?: string;
  /** The scroll view that clips this slot; drops outside it do not count. */
  readonly clipRef?: ViewRef;
};

/**
 * One foundation slot, exactly one card in size. Empty slots invite a category card; active slots
 * show the category card with a progress badge. It renders data only and never validates an
 * assignment.
 */
export function FoundationSlotView({
  slot,
  cardWidth,
  cardHeight,
  onPress,
  testID,
  clipRef,
}: FoundationSlotViewProps) {
  const dropRef = useDropZone({ kind: 'foundation', slotIndex: slot.slotIndex }, { clipRef });
  const cardSize = { width: cardWidth, height: cardHeight };
  const hint = slot.validDestination
    ? strings.game.destinationHint
    : slot.isEmpty
      ? strings.game.activateCategoryHint
      : undefined;

  if (slot.isEmpty) {
    // The Pressable always renders so the slot keeps one stable, labelled node.
    return (
      <Pressable
        ref={dropRef}
        testID={testID ?? `foundation-slot-${slot.slotIndex}`}
        accessibilityRole="button"
        accessibilityLabel={`Empty foundation slot ${slot.slotIndex + 1}`}
        accessibilityHint={hint}
        accessibilityState={{ disabled: !onPress }}
        disabled={!onPress}
        onPress={onPress ? () => onPress(slot.slotIndex) : undefined}
        style={cardSize}
      >
        <View accessible={false} style={styles.empty}>
          <Text style={styles.emptyPlus}>+</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      ref={dropRef}
      testID={testID ?? `foundation-slot-${slot.slotIndex}`}
      accessibilityRole="button"
      accessibilityLabel={`${slot.categoryName ?? ''} ${slot.progressLabel}`}
      accessibilityHint={hint}
      onPress={onPress ? () => onPress(slot.slotIndex) : undefined}
      style={cardSize}
    >
      <CategoryCardView
        label={slot.categoryName ?? ''}
        width={cardWidth}
        height={cardHeight}
        disabled
      />
      <View pointerEvents="none" style={styles.progressBadge}>
        <Text style={styles.progressText}>{slot.progressLabel}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(0, 0, 0, 0.10)',
  },
  emptyPlus: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
  },
  progressBadge: {
    position: 'absolute',
    bottom: spacing.xs,
    alignSelf: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  progressText: {
    color: colors.text,
    fontSize: 9,
    fontWeight: '700',
  },
});
