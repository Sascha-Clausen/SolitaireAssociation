import { Pressable, StyleSheet, Text, View } from 'react-native';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { useStrings } from '../i18n/strings-context';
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
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const showBack = remainingCount > 0;
  const recycles = !showBack && canRecycle;
  const enabled = showBack ? canDraw : canRecycle;

  return (
    <View testID={testID ?? 'draw-pile'} style={styles.container}>
      <Pressable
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
                testID="draw-pile-recycle-icon"
                style={[styles.recycleIcon, { fontSize: Math.round(cardWidth * 0.45) }]}
              >
                ↻
              </Text>
            ) : null}
          </View>
        )}
        {/* Wider than the card, so a long count stays on one line. */}
        <View pointerEvents="none" style={styles.countRow}>
          <View testID="draw-pile-count" style={styles.countBadge}>
            <Text numberOfLines={1} style={styles.countText}>
              {strings.game.cardsLeft(remainingCount)}
            </Text>
          </View>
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
    countRow: {
      position: 'absolute',
      bottom: -6,
      left: -spacing.md,
      right: -spacing.md,
      alignItems: 'center',
    },
    countBadge: {
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.countBadge,
      borderWidth: 1,
      borderColor: theme.colors.countBadgeBorder,
      paddingHorizontal: spacing.xs,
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
