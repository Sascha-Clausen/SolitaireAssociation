import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { useStrings } from '../i18n/strings-context';
import { CONTROL_ICONS } from '../icons/control-icons';
import type { CountUp } from '../hooks/use-count-up';
import { MovesBadge } from './moves-badge';
import { RoundIconButton } from './round-icon-button';

export type GameHeaderProps = {
  readonly levelName: string;
  readonly movesRemaining: number;
  readonly completedCategories: number;
  readonly totalCategories: number;
  readonly onMenuPress?: () => void;
  readonly onBackPress?: () => void;
  /** A new value pulses the moves badge. */
  readonly movesPulseKey?: number | null;
  /** Moves were granted: the badge counts up to them. */
  readonly movesCountUp?: CountUp | null;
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
  movesPulseKey = null,
  movesCountUp = null,
}: GameHeaderProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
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

        <MovesBadge
          movesRemaining={movesRemaining}
          pending={pending}
          pulseKey={movesPulseKey}
          countUp={movesCountUp}
        />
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
  });
