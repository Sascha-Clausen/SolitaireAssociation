import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme';
import { strings } from '../strings';
import { SoundPressable } from './sound-pressable';

export type GameHeaderProps = {
  readonly levelName: string;
  readonly movesRemaining: number;
  readonly completedCategories: number;
  readonly totalCategories: number;
  readonly onMenuPress?: () => void;
  readonly onBackPress?: () => void;
};

/**
 * The in-game header: level name, category progress, remaining moves, and the menu affordances.
 */
export function GameHeader({
  levelName,
  movesRemaining,
  completedCategories,
  totalCategories,
  onMenuPress,
  onBackPress,
}: GameHeaderProps) {
  const lowMoves = movesRemaining <= 5;

  return (
    <View style={styles.container}>
      <SoundPressable
        accessibilityRole="button"
        accessibilityLabel={strings.game.back}
        onPress={onBackPress}
        disabled={!onBackPress}
        testID="game-back-button"
        style={styles.iconButton}
      >
        <Text style={styles.iconText}>‹</Text>
      </SoundPressable>

      <View style={styles.titleBlock}>
        <Text numberOfLines={1} style={styles.title}>
          {strings.game.level(levelName)}
        </Text>
        <Text style={styles.subtitle}>
          {strings.game.categories(completedCategories, totalCategories)}
        </Text>
      </View>

      <View
        testID="moves-pill"
        accessible
        accessibilityLabel={strings.game.movesRemaining(movesRemaining)}
        accessibilityLiveRegion="polite"
        style={[styles.movesPill, lowMoves ? styles.movesPillLow : null]}
      >
        <Text style={[styles.movesValue, lowMoves ? styles.movesValueLow : null]}>
          {movesRemaining}
        </Text>
        <Text style={[styles.movesLabel, lowMoves ? styles.movesLabelLow : null]}>
          {strings.game.movesLeft}
        </Text>
      </View>

      <SoundPressable
        accessibilityRole="button"
        accessibilityLabel={strings.game.menu}
        onPress={onMenuPress}
        disabled={!onMenuPress}
        testID="game-menu-button"
        style={styles.iconButton}
      >
        <Text style={styles.menuIcon}>☰</Text>
      </SoundPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.feltDark,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  iconText: {
    color: colors.textOnDark,
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '600',
  },
  menuIcon: {
    color: colors.textOnDark,
    fontSize: 17,
    fontWeight: '700',
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: colors.textOnDark,
    fontSize: typography.heading.fontSize,
    fontWeight: '700',
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.68)',
    fontSize: typography.caption.fontSize,
    fontWeight: '500',
  },
  movesPill: {
    alignItems: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    minWidth: 52,
  },
  movesPillLow: {
    backgroundColor: colors.danger,
  },
  movesValue: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 18,
  },
  movesValueLow: {
    color: colors.textOnDark,
  },
  movesLabel: {
    color: colors.textMuted,
    fontSize: 8,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  movesLabelLow: {
    color: 'rgba(255, 255, 255, 0.82)',
  },
});
