import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cardRadius, colors, fonts, radii, spacing } from '../theme';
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
 * The draw pile, the only draw and recycle control. Tapping it draws; once it is empty, tapping it
 * recycles the waste pile. With both piles empty it is disabled.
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
  const recycles = !showBack && canRecycle;
  const enabled = showBack ? canDraw : canRecycle;
  const accessibilityLabel = recycles
    ? strings.game.recycleWaste
    : strings.game.drawLabel(remainingCount);
  let accessibilityHint: string | undefined;
  if (recycles) {
    accessibilityHint = strings.game.recycleHint;
  } else if (showBack) {
    accessibilityHint = strings.game.drawHint;
  }

  return (
    <View testID={testID ?? 'draw-pile'} style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        onPress={showBack ? onDraw : onRecycle}
        testID="draw-pile-button"
        style={({ pressed }) => [
          styles.stack,
          { width: cardWidth, height: cardHeight },
          pressed && enabled ? styles.pressed : null,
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
            style={[
              styles.empty,
              { width: cardWidth, height: cardHeight, borderRadius: cardRadius(cardWidth) },
            ]}
          >
            {recycles ? (
              <Text
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                testID="draw-pile-recycle-icon"
                style={[styles.recycleIcon, { fontSize: Math.round(cardWidth * 0.45) }]}
              >
                ↻
              </Text>
            ) : null}
          </View>
        )}
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{strings.game.cardsLeft(remainingCount)}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  stack: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shadowCard: {
    position: 'absolute',
    backgroundColor: colors.blueberryDeep,
    borderRadius: radii.lg,
    opacity: 0.6,
  },
  offsetCard: {
    transform: [{ translateX: -2 }, { translateY: -2 }],
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 251, 242, 0.3)',
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
  },
  countBadge: {
    position: 'absolute',
    bottom: -9,
    borderRadius: radii.pill,
    backgroundColor: colors.feltDark,
    borderWidth: 2,
    borderColor: colors.paper,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  countText: {
    color: colors.textOnDark,
    fontSize: 11,
    fontFamily: fonts.label,
  },
  recycleIcon: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
