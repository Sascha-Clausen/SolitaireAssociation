import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, raisedEdge, spacing } from '../theme';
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

/** Below this many moves left, the counter turns coral. */
export const LOW_MOVES_THRESHOLD = 20;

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
  const lowMoves = movesRemaining < LOW_MOVES_THRESHOLD;
  const share = totalCategories > 0 ? completedCategories / totalCategories : 0;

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
        <Text numberOfLines={1} style={styles.subtitle}>
          {strings.game.categories(completedCategories, totalCategories)}
        </Text>
        <View style={styles.progressTrack}>
          <View
            testID="category-progress-fill"
            style={[styles.progressFill, { width: `${Math.round(share * 100)}%` }]}
          />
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
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.feltDark,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  iconText: {
    color: colors.textOnDark,
    fontSize: 28,
    lineHeight: 30,
    fontFamily: fonts.display,
  },
  menuIcon: {
    color: colors.textOnDark,
    fontSize: 17,
    fontFamily: fonts.display,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: colors.textOnDark,
    fontSize: 22,
    lineHeight: 26,
    fontFamily: fonts.display,
  },
  subtitle: {
    color: colors.mint,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fonts.word,
  },
  progressTrack: {
    width: 110,
    height: 6,
    marginTop: 4,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.honey,
  },
  movesPill: {
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: colors.honey,
    ...raisedEdge(colors.honeyDeep),
    paddingHorizontal: 14,
    paddingTop: 5,
    paddingBottom: 4,
    minWidth: 64,
  },
  movesPillLow: {
    backgroundColor: colors.coral,
    borderBottomColor: colors.coralDeep,
  },
  movesValue: {
    color: colors.cocoa,
    fontSize: 22,
    lineHeight: 24,
    fontFamily: fonts.displayBold,
  },
  movesValueLow: {
    color: colors.coralInk,
  },
  movesLabel: {
    color: colors.cocoaMuted,
    fontSize: 10,
    fontFamily: fonts.label,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  movesLabelLow: {
    color: colors.coralInk,
  },
});
