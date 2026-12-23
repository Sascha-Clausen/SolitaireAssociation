import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { useStrings } from '../i18n/strings-context';
import { CONTROL_ICONS } from '../icons/control-icons';
import { RoundIconButton } from './round-icon-button';

export type GameHeaderProps = {
  readonly levelName: string;
  readonly movesRemaining: number;
  readonly completedCategories: number;
  readonly totalCategories: number;
  readonly onMenuPress?: () => void;
  readonly onBackPress?: () => void;
  /** True while the level does not exist yet: its counts are blank, in their usual places. */
  readonly pending?: boolean;
};

/**
 * The in-game header: a round Back button, a long status pill (level name, category progress, remaining moves)
 * and a round Menu button.
 */
export function GameHeader({
  levelName,
  movesRemaining,
  completedCategories,
  totalCategories,
  onMenuPress,
  onBackPress,
  pending = false,
}: GameHeaderProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  const lowMoves = movesRemaining <= 5;

  return (
    <View style={styles.container}>
      <RoundIconButton icon={CONTROL_ICONS.back} onPress={onBackPress} testID="game-back-button" />

      <View testID="game-status-pill" style={styles.statusPill}>
        <View style={styles.titleBlock}>
          <Text numberOfLines={1} style={styles.title}>
            {strings.game.level(levelName)}
          </Text>
          <Text numberOfLines={1} style={[styles.subtitle, pending ? styles.blank : null]}>
            {strings.game.categories(completedCategories, totalCategories)}
          </Text>
        </View>

        <View
          testID="moves-pill"
          style={[
            styles.movesPill,
            lowMoves && !pending ? styles.movesPillLow : null,
            pending ? styles.blank : null,
          ]}
        >
          <Text style={[styles.movesValue, lowMoves ? styles.movesValueLow : null]}>
            {movesRemaining}
          </Text>
          <Text style={[styles.movesLabel, lowMoves ? styles.movesLabelLow : null]}>
            {strings.game.movesLeft}
          </Text>
        </View>
      </View>

      <RoundIconButton icon={CONTROL_ICONS.menu} onPress={onMenuPress} testID="game-menu-button" />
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
    statusPill: {
      flex: 1,
      minWidth: 0,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      padding: 3,
      paddingLeft: spacing.md,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.headerPill,
      borderWidth: 2,
      borderColor: theme.colors.headerPillBorder,
      ...theme.shadows.headerPill,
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
    blank: {
      opacity: 0,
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
      ...theme.shadows.movesBadge,
    },
    movesPillLow: {
      backgroundColor: theme.colors.movesBadgeLow,
      borderColor: theme.colors.movesBadgeLowBorder,
      ...theme.shadows.movesBadgeLow,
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
