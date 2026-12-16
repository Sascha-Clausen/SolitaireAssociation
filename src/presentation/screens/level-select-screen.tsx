import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SoundPressable } from '../components/sound-pressable';
import { spacing, typography } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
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
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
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
            <ActivityIndicator color={theme.colors.accent} />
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
              theme.shadows.floating,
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

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: 'transparent',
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
      color: theme.colors.accentOnBackground,
      fontSize: typography.caption.fontSize,
      ...theme.fonts.heavy,
      letterSpacing: 2,
      textTransform: 'uppercase',
      ...theme.backgroundTextShadow,
    },
    title: {
      color: theme.colors.textOnBackground,
      fontSize: typography.title.fontSize,
      ...theme.fonts.heavy,
      ...theme.backgroundTextShadow,
    },
    subtitle: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 15,
      ...theme.backgroundTextShadow,
    },
    progressPill: {
      alignSelf: 'flex-start',
      marginTop: spacing.xs,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.panel,
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
    },
    progressText: {
      color: theme.colors.textOnBackground,
      fontSize: typography.caption.fontSize,
      ...theme.fonts.bold,
    },
    stateBox: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xxl,
    },
    stateText: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 14,
      ...theme.backgroundTextShadow,
    },
    errorBox: {
      gap: spacing.sm,
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      borderColor: theme.colors.danger,
      backgroundColor: theme.colors.dangerPanel,
      padding: spacing.lg,
    },
    errorTitle: {
      color: theme.colors.textOnBackground,
      fontSize: 16,
      ...theme.fonts.bold,
    },
    errorBody: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 13,
    },
    retryButton: {
      alignSelf: 'flex-start',
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.buttonPrimary,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    retryText: {
      color: theme.colors.buttonPrimaryText,
      fontSize: 14,
      ...theme.fonts.bold,
    },
    continueCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.buttonPrimary,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      gap: spacing.md,
    },
    continueText: {
      flex: 1,
      gap: 1,
    },
    continueLabel: {
      color: theme.colors.buttonPrimaryText,
      fontSize: 20,
      ...theme.fonts.heavy,
    },
    continueHint: {
      color: theme.colors.buttonPrimaryText,
      fontSize: 13,
      ...theme.fonts.medium,
    },
    continueChevron: {
      color: theme.colors.buttonPrimaryText,
      fontSize: 30,
      ...theme.fonts.medium,
      lineHeight: 32,
    },
    list: {
      gap: spacing.sm,
    },
    levelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.panel,
      borderWidth: 1,
      borderColor: theme.colors.panelBorder,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    levelText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    levelName: {
      color: theme.colors.textOnBackground,
      fontSize: 17,
      ...theme.fonts.bold,
    },
    levelMeta: {
      color: theme.colors.textOnBackgroundFaint,
      fontSize: 12,
      ...theme.fonts.regular,
    },
    badge: {
      borderRadius: theme.radii.pill,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
    },
    badgeComplete: {
      backgroundColor: theme.colors.successPanel,
    },
    badgePending: {
      backgroundColor: theme.colors.panel,
    },
    badgeText: {
      fontSize: 10,
      ...theme.fonts.bold,
    },
    badgeTextComplete: {
      color: theme.colors.textOnBackground,
    },
    badgeTextPending: {
      color: theme.colors.textOnBackgroundFaint,
    },
    chevron: {
      color: theme.colors.textOnBackgroundFaint,
      fontSize: 26,
      lineHeight: 28,
    },
    rulesButton: {
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.md,
      borderWidth: 1,
      borderColor: theme.colors.panelHighlightBorder,
      paddingVertical: spacing.md,
      marginTop: spacing.sm,
      backgroundColor: theme.colors.backgroundButton,
    },
    rulesButtonText: {
      color: theme.colors.textOnBackground,
      fontSize: 15,
      ...theme.fonts.bold,
    },
    pressed: {
      opacity: 0.82,
    },
  });
