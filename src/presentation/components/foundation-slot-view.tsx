import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ViewRef } from '../drag/drag-context';
import { useDropZone } from '../drag/use-drop-zone';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { colors, fonts } from '../theme';
import type { JoinAnimation } from '@/application/options/app-options';
import { CategoryCardView, categoryCardRadius } from './category-card-view';
import { FoundationPulse } from './foundation-pulse';
import { strings } from '../strings';

export type FoundationSlotViewProps = {
  readonly slot: FoundationSlotViewModel;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onPress?: (slotIndex: number) => void;
  readonly testID?: string;
  /** The scroll view that clips this slot; drops outside it do not count. */
  readonly clipRef?: ViewRef;
  /** The Word joins category style (`docs/game-rules.md` §8.2). */
  readonly joinAnimation?: JoinAnimation;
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
  joinAnimation = 'dip',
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
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.empty, { borderRadius: categoryCardRadius(cardWidth) }]}
        >
          <TagIcon size={Math.max(12, Math.round(cardWidth * 0.24))} />
          <Text
            accessibilityElementsHidden
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[styles.emptyText, { fontSize: Math.max(8, Math.round(cardWidth * 0.14)) }]}
          >
            {strings.board.dropCategory}
          </Text>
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
      <FoundationPulse
        pulseKey={slot.pulseKey}
        joinAnimation={joinAnimation}
        radius={categoryCardRadius(cardWidth)}
      >
        <CategoryCardView
          label={slot.categoryName ?? ''}
          width={cardWidth}
          height={cardHeight}
          disabled
          wordCount={{ current: slot.assignedCount, total: slot.requiredCount }}
          wordCountPopKey={slot.pulseKey}
          ribbon
        />
      </FoundationPulse>
    </Pressable>
  );
}

/** A price-tag outline with a hole, drawn with views: the "a category goes here" mark. */
function TagIcon({ size }: { readonly size: number }) {
  const hole = Math.max(3, Math.round(size * 0.2));
  return (
    <View
      testID="foundation-slot-tag-icon"
      style={[styles.tag, { width: size, height: size, borderRadius: Math.round(size * 0.18) }]}
    >
      <View style={[styles.tagHole, { width: hole, height: hole, borderRadius: hole / 2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 4,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 251, 242, 0.45)',
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
  },
  emptyText: {
    color: colors.mint,
    fontFamily: fonts.word,
    textAlign: 'center',
  },
  tag: {
    borderWidth: 2,
    borderColor: colors.mint,
    borderTopRightRadius: 0,
    transform: [{ rotate: '45deg' }],
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    padding: 2,
  },
  tagHole: {
    borderWidth: 1.5,
    borderColor: colors.mint,
  },
});
