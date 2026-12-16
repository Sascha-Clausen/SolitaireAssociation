import { Pressable, StyleSheet, Text, View } from 'react-native';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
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
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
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
              { width: cardWidth, height: cardHeight, borderRadius: theme.radii.md },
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

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
    },
    stack: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    shadowCard: {
      position: 'absolute',
      backgroundColor: theme.colors.cardBack,
      borderRadius: theme.radii.md,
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
      borderColor: theme.colors.emptySlotBorder,
      backgroundColor: theme.colors.emptySlotFill,
    },
    countBadge: {
      position: 'absolute',
      bottom: -6,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.countBadge,
      borderWidth: 1,
      borderColor: theme.colors.countBadgeBorder,
      paddingHorizontal: spacing.sm,
      paddingVertical: 1,
    },
    countText: {
      color: theme.colors.countBadgeText,
      fontSize: 9,
      ...theme.fonts.bold,
    },
    recycleIcon: {
      color: theme.colors.emptySlotMark,
      ...theme.fonts.bold,
    },
    pressed: {
      opacity: 0.8,
    },
  });
