import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { strings } from '../strings';
import { CONTROL_ICONS } from '../icons/control-icons';
import { RoundIconButton } from './round-icon-button';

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
  const styles = useThemedStyles(makeStyles);
  const lowMoves = movesRemaining <= 5;

  return (
    <View style={styles.container}>
      <View testID="game-title-pill" style={styles.titlePill}>
        <RoundIconButton
          icon={CONTROL_ICONS.back}
          accessibilityLabel={strings.game.back}
          onPress={onBackPress}
          testID="game-back-button"
        />
        <View style={styles.titleBlock}>
          <Text numberOfLines={1} style={styles.title}>
            {strings.game.level(levelName)}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {strings.game.categories(completedCategories, totalCategories)}
          </Text>
        </View>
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

      <RoundIconButton
        icon={CONTROL_ICONS.menu}
        accessibilityLabel={strings.game.menu}
        onPress={onMenuPress}
        testID="game-menu-button"
      />
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: theme.colors.headerBar,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.headerBarBorder,
    },
    titlePill: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      padding: 3,
      paddingRight: spacing.md,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.headerPill,
      borderWidth: 2,
      borderColor: theme.colors.headerPillBorder,
    },
    titleBlock: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      color: theme.colors.headerText,
      fontSize: typography.heading.fontSize,
      lineHeight: typography.heading.fontSize + 4,
      ...theme.fonts.heavy,
    },
    subtitle: {
      color: theme.colors.headerSubtext,
      fontSize: 13,
      ...theme.fonts.medium,
    },
    movesPill: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.movesBadge,
      borderWidth: 2,
      borderColor: theme.colors.movesBadgeBorder,
      paddingHorizontal: spacing.md,
      paddingVertical: 3,
      minWidth: 64,
      ...theme.shadows.button,
    },
    movesPillLow: {
      backgroundColor: theme.colors.movesBadgeLow,
    },
    movesValue: {
      color: theme.colors.movesBadgeText,
      fontSize: 18,
      lineHeight: 21,
      ...theme.fonts.heavy,
    },
    movesValueLow: {
      color: theme.colors.movesBadgeLowText,
    },
    movesLabel: {
      color: theme.colors.movesBadgeLabel,
      fontSize: 8,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      ...theme.fonts.bold,
    },
    movesLabelLow: {
      color: theme.colors.movesBadgeLowLabel,
    },
  });
