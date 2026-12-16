import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ViewRef } from '../drag/drag-context';
import { useDropZone } from '../drag/use-drop-zone';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import type { CompleteAnimation, JoinAnimation } from '@/application/options/app-options';
import { CategoryCardView } from './category-card-view';
import { COMPLETE_ANIMATIONS, JOIN_ANIMATIONS } from './foundation-motion';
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
  /** The Category completes style (`docs/game-rules.md` §8.3). */
  readonly completeAnimation?: CompleteAnimation;
  /** The completion animation with this key has ended (`docs/game-rules.md` §8.3). */
  readonly onCompletionDone?: (key: number) => void;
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
  completeAnimation = 'dip',
  onCompletionDone,
}: FoundationSlotViewProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const dropRef = useDropZone(
    { kind: 'foundation', slotIndex: slot.slotIndex },
    {
      clipRef,
      legal: slot.validDestination,
    },
  );
  const cardSize = { width: cardWidth, height: cardHeight };
  const hint = slot.validDestination
    ? strings.game.destinationHint
    : slot.isEmpty
      ? strings.game.activateCategoryHint
      : undefined;

  if (slot.isEmpty) {
    const completing = slot.completing ?? null;
    const CompleteAnimationView = COMPLETE_ANIMATIONS[completeAnimation];
    // The Pressable always renders so the slot keeps one stable, labelled node. A completing
    // category is only a look: the slot keeps the empty slot's label, hint and press.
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
        {completing === null ? (
          <View accessible={false} style={styles.empty}>
            <Text style={styles.emptyPlus}>+</Text>
          </View>
        ) : (
          <CompleteAnimationView
            key={completing.key}
            playKey={completing.key}
            radius={cardRadius(cardWidth, theme)}
            playOnMount
            onDone={() => onCompletionDone?.(completing.key)}
          >
            <CategoryCardView
              label={completing.categoryName}
              width={cardWidth}
              height={cardHeight}
              disabled
              wordCount={{ current: completing.requiredCount, total: completing.requiredCount }}
            />
          </CompleteAnimationView>
        )}
      </Pressable>
    );
  }

  const JoinAnimationView = JOIN_ANIMATIONS[joinAnimation];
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
      <JoinAnimationView playKey={slot.pulseKey} radius={cardRadius(cardWidth, theme)}>
        <CategoryCardView
          label={slot.categoryName ?? ''}
          width={cardWidth}
          height={cardHeight}
          disabled
          wordCount={{ current: slot.assignedCount, total: slot.requiredCount }}
          wordCountPopKey={slot.pulseKey}
        />
      </JoinAnimationView>
    </Pressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    empty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: theme.colors.emptySlotBorder,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.emptySlotFill,
    },
    emptyPlus: {
      color: theme.colors.emptySlotMark,
      fontSize: 28,
      ...theme.fonts.bold,
      lineHeight: 32,
    },
  });
