import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { colors, radii, spacing, typography } from '../theme';
import { CategoryCardView } from './category-card-view';
import { strings } from '../strings';

export type FoundationSlotViewProps = {
  readonly slot: FoundationSlotViewModel;
  readonly slotWidth: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onPress?: (slotIndex: number) => void;
  readonly testID?: string;
};

/**
 * One foundation slot. Empty slots invite a category card; active slots show the category, its
 * assigned words, and a progress bar. It renders data only and never validates an assignment.
 */
export function FoundationSlotView({
  slot,
  slotWidth,
  cardWidth,
  cardHeight,
  onPress,
  testID,
}: FoundationSlotViewProps) {
  const innerCardWidth = Math.max(32, Math.min(cardWidth, slotWidth - spacing.sm));
  const innerCardHeight = Math.max(
    34,
    Math.round(Math.min(cardHeight * 0.74, innerCardWidth * 1.15)),
  );
  const categoryCardHeight = Math.min(innerCardHeight, Math.round(innerCardWidth * 1.2));
  const hint = slot.validDestination
    ? strings.game.destinationHint
    : slot.isEmpty
      ? strings.game.activateCategoryHint
      : undefined;

  if (slot.isEmpty) {
    const emptyContent = (
      <View
        accessible={false}
        style={[styles.empty, { width: slotWidth, minHeight: innerCardHeight }]}
      >
        <Text style={styles.emptyPlus}>+</Text>
        <Text style={styles.emptyLabel}>{strings.game.emptySlot}</Text>
        {slot.validDestination ? (
          <View
            pointerEvents="none"
            testID={`foundation-destination-${slot.slotIndex}`}
            style={styles.destination}
          />
        ) : null}
      </View>
    );

    // The Pressable always renders so the slot keeps one stable, labelled node.
    return (
      <Pressable
        testID={testID ?? `foundation-slot-${slot.slotIndex}`}
        accessibilityRole="button"
        accessibilityLabel={`Empty foundation slot ${slot.slotIndex + 1}`}
        accessibilityHint={hint}
        accessibilityState={{ disabled: !onPress }}
        disabled={!onPress}
        onPress={onPress ? () => onPress(slot.slotIndex) : undefined}
      >
        {emptyContent}
      </Pressable>
    );
  }

  return (
    <Pressable
      testID={testID ?? `foundation-slot-${slot.slotIndex}`}
      accessibilityRole="button"
      accessibilityLabel={`${slot.categoryName ?? ''} ${slot.progressLabel}`}
      accessibilityHint={hint}
      onPress={onPress ? () => onPress(slot.slotIndex) : undefined}
      style={[styles.slot, { width: slotWidth }]}
    >
      <CategoryCardView
        label={slot.categoryName ?? ''}
        width={innerCardWidth}
        height={categoryCardHeight}
        disabled
      />
      <View style={styles.progressRow}>
        <Text style={styles.progressLabel}>{slot.progressLabel}</Text>
      </View>
      <View style={[styles.progressTrack, { width: innerCardWidth }]}>
        <View
          style={[
            styles.progressFill,
            { width: `${Math.round(slot.progress * 100)}%` as `${number}%` },
          ]}
        />
      </View>
      <View style={styles.words}>
        {slot.words.map((word) => (
          <View key={word.id} style={styles.wordChip}>
            <Text numberOfLines={1} style={styles.wordChipText}>
              {word.label}
            </Text>
          </View>
        ))}
      </View>
      {slot.validDestination ? (
        <View
          pointerEvents="none"
          testID={`foundation-destination-${slot.slotIndex}`}
          style={styles.destination}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: {
    position: 'relative',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  empty: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(0, 0, 0, 0.10)',
    gap: 2,
  },
  emptyPlus: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
  },
  emptyLabel: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 9,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  destination: {
    position: 'absolute',
    top: -2,
    right: -2,
    bottom: -2,
    left: -2,
    borderWidth: 2,
    borderColor: colors.gold,
    borderRadius: radii.md,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressLabel: {
    color: colors.textOnDark,
    fontSize: typography.caption.fontSize,
    fontWeight: '600',
  },
  progressTrack: {
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    backgroundColor: colors.gold,
  },
  words: {
    width: '100%',
    alignItems: 'center',
    gap: 2,
  },
  wordChip: {
    maxWidth: '100%',
    backgroundColor: colors.cardFaceMuted,
    borderRadius: radii.sm,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  wordChipText: {
    color: colors.text,
    fontSize: 9,
    fontWeight: '600',
  },
});
