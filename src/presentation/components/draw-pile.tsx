import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme';
import { strings } from '../strings';
import { CardBack } from './card-back';

export type DrawPileProps = {
  readonly remainingCount: number;
  readonly canDraw: boolean;
  readonly canRecycle: boolean;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onDraw?: () => void;
  readonly onRecycle?: () => void;
  readonly testID?: string;
};

/**
 * The draw pile and its recycle affordance. Tapping the stack draws; when the draw pile is empty
 * the action button switches to recycle.
 */
export function DrawPile({
  remainingCount,
  canDraw,
  canRecycle,
  cardWidth,
  cardHeight,
  onDraw,
  onRecycle,
  testID,
}: DrawPileProps) {
  const showBack = remainingCount > 0;

  return (
    <View testID={testID ?? 'draw-pile'} style={styles.container}>
      <Text style={styles.label}>{strings.game.drawPile}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.game.drawLabel(remainingCount)}
        accessibilityHint={strings.game.drawHint}
        accessibilityState={{ disabled: !canDraw }}
        disabled={!canDraw}
        onPress={onDraw}
        testID="draw-pile-button"
        style={({ pressed }) => [
          styles.stack,
          { width: cardWidth, height: cardHeight },
          pressed && canDraw ? styles.pressed : null,
        ]}
      >
        {showBack ? (
          <>
            <View style={[styles.shadowCard, { width: cardWidth, height: cardHeight }]} />
            <View
              style={[
                styles.shadowCard,
                styles.offsetCard,
                { width: cardWidth, height: cardHeight },
              ]}
            />
            <CardBack width={cardWidth} height={cardHeight} />
          </>
        ) : (
          <View
            style={[styles.empty, { width: cardWidth, height: cardHeight, borderRadius: radii.md }]}
          >
            <Text style={styles.emptyText}>{strings.game.emptyDraw}</Text>
          </View>
        )}
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{strings.game.cardsLeft(remainingCount)}</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.game.recycleWaste}
        accessibilityHint={strings.game.recycleHint}
        hitSlop={spacing.sm}
        accessibilityState={{ disabled: !canRecycle }}
        disabled={!canRecycle}
        onPress={onRecycle}
        testID="recycle-button"
        style={[styles.recycle, !canRecycle ? styles.recycleDisabled : null]}
      >
        <Text style={[styles.recycleText, !canRecycle ? styles.recycleTextDisabled : null]}>
          {strings.game.recycle}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: typography.caption.fontSize,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  stack: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shadowCard: {
    position: 'absolute',
    backgroundColor: colors.cardBack,
    borderRadius: radii.md,
    opacity: 0.5,
  },
  offsetCard: {
    transform: [{ translateX: -2 }, { translateY: -2 }],
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.32)',
    backgroundColor: 'rgba(0, 0, 0, 0.10)',
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 10,
    fontWeight: '600',
  },
  countBadge: {
    position: 'absolute',
    bottom: -6,
    borderRadius: radii.pill,
    backgroundColor: colors.feltDark,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  countText: {
    color: colors.textOnDark,
    fontSize: 9,
    fontWeight: '700',
  },
  recycle: {
    borderRadius: radii.pill,
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  recycleDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  recycleText: {
    color: colors.text,
    fontSize: 10,
    fontWeight: '700',
  },
  recycleTextDisabled: {
    color: 'rgba(255, 255, 255, 0.4)',
  },
  pressed: {
    opacity: 0.8,
  },
});
