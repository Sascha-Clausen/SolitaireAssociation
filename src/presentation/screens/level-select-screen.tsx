import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SoundPressable } from '../components/sound-pressable';
import { colors, radii, shadows, spacing, typography } from '../theme';
import { strings } from '../strings';
import type { LevelSelectViewModel } from '../selectors/level-select-view-model';

export type LevelSelectScreenProps = {
  readonly viewModel: LevelSelectViewModel | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly onOpenLevel: (levelId: string) => void;
  readonly onContinue: (levelId: string) => void;
  readonly onHowToPlay: () => void;
  readonly onRetry: () => void;
};

/**
 * The level-select screen. It renders a view model and forwards taps; navigation and loading
 * live in the route and hook.
 */
export function LevelSelectScreen({
  viewModel,
  loading,
  error,
  onOpenLevel,
  onContinue,
  onHowToPlay,
  onRetry,
}: LevelSelectScreenProps) {
  const showInitialLoading = loading && viewModel === null;
  const continueItem = viewModel?.continueItem ?? null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>{strings.appName}</Text>
          <Text style={styles.title}>{strings.levelSelect.title}</Text>
          <Text style={styles.subtitle}>{strings.levelSelect.subtitle}</Text>
          {viewModel ? (
            <View style={styles.progressPill}>
              <Text style={styles.progressText}>
                {strings.levelSelect.completedCount(viewModel.completedCount, viewModel.totalCount)}
              </Text>
            </View>
          ) : null}
        </View>

        {showInitialLoading ? (
          <View style={styles.stateBox} testID="level-select-loading">
            <ActivityIndicator color={colors.gold} />
            <Text style={styles.stateText}>{strings.levelSelect.loading}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox} testID="level-select-error">
            <Text style={styles.errorTitle}>{strings.levelSelect.errorTitle}</Text>
            <Text style={styles.errorBody}>{error}</Text>
            <SoundPressable
              accessibilityRole="button"
              onPress={onRetry}
              testID="level-select-retry"
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>{strings.levelSelect.retry}</Text>
            </SoundPressable>
          </View>
        ) : null}

        {continueItem ? (
          <SoundPressable
            accessibilityRole="button"
            accessibilityLabel={strings.levelSelect.continueHint(continueItem.name)}
            onPress={() => onContinue(continueItem.id)}
            testID="continue-button"
            style={({ pressed }) => [
              styles.continueCard,
              shadows.floating,
              pressed ? styles.pressed : null,
            ]}
          >
            <View style={styles.continueText}>
              <Text style={styles.continueLabel}>{strings.levelSelect.continue}</Text>
              <Text style={styles.continueHint}>
                {strings.levelSelect.continueHint(continueItem.name)}
              </Text>
            </View>
            <Text style={styles.continueChevron}>›</Text>
          </SoundPressable>
        ) : null}

        {viewModel ? (
          <View style={styles.list} testID="level-list">
            {viewModel.items.map((level) => (
              <SoundPressable
                key={level.id}
                accessibilityRole="button"
                accessibilityLabel={`${level.name}, ${
                  level.completed ? strings.levelSelect.completed : strings.levelSelect.notStarted
                }`}
                onPress={() => onOpenLevel(level.id)}
                testID={`level-item-${level.id}`}
                style={({ pressed }) => [styles.levelRow, pressed ? styles.pressed : null]}
              >
                <View style={styles.levelText}>
                  <Text numberOfLines={1} style={styles.levelName}>
                    {level.name}
                  </Text>
                  <Text style={styles.levelMeta}>
                    {strings.levelSelect.categories(level.categoryCount)}
                    {'  ·  '}
                    {strings.levelSelect.moves(level.moves)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.badge,
                    level.completed ? styles.badgeComplete : styles.badgePending,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      level.completed ? styles.badgeTextComplete : styles.badgeTextPending,
                    ]}
                  >
                    {level.completed
                      ? strings.levelSelect.completed
                      : strings.levelSelect.notStarted}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </SoundPressable>
            ))}
          </View>
        ) : null}

        <SoundPressable
          accessibilityRole="button"
          onPress={onHowToPlay}
          testID="how-to-play-button"
          style={({ pressed }) => [styles.rulesButton, pressed ? styles.pressed : null]}
        >
          <Text style={styles.rulesButtonText}>{strings.levelSelect.howToPlay}</Text>
        </SoundPressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.felt,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  hero: {
    gap: spacing.xs,
  },
  eyebrow: {
    color: colors.gold,
    fontSize: typography.caption.fontSize,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.textOnDark,
    fontSize: typography.title.fontSize,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 15,
  },
  progressPill: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  progressText: {
    color: colors.textOnDark,
    fontSize: typography.caption.fontSize,
    fontWeight: '700',
  },
  stateBox: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  stateText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 14,
  },
  errorBox: {
    gap: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: 'rgba(192, 57, 43, 0.18)',
    padding: spacing.lg,
  },
  errorTitle: {
    color: colors.textOnDark,
    fontSize: 16,
    fontWeight: '700',
  },
  errorBody: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 13,
  },
  retryButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  retryText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  continueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.lg,
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  continueText: {
    flex: 1,
    gap: 1,
  },
  continueLabel: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  continueHint: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  continueChevron: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '600',
    lineHeight: 32,
  },
  list: {
    gap: spacing.sm,
  },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  levelText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  levelName: {
    color: colors.textOnDark,
    fontSize: 17,
    fontWeight: '700',
  },
  levelMeta: {
    color: 'rgba(255, 255, 255, 0.62)',
    fontSize: 12,
    fontWeight: '500',
  },
  badge: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  badgeComplete: {
    backgroundColor: 'rgba(46, 125, 50, 0.9)',
  },
  badgePending: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  badgeTextComplete: {
    color: colors.textOnDark,
  },
  badgeTextPending: {
    color: 'rgba(255, 255, 255, 0.65)',
  },
  chevron: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 26,
    lineHeight: 28,
  },
  rulesButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
  rulesButtonText: {
    color: colors.textOnDark,
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
  },
});
