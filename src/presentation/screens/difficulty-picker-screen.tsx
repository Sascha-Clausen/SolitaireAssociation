import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { ConfirmModal } from '../components/confirm-modal';
import { SoundPressable } from '../components/sound-pressable';
import { useAnnouncement } from '../hooks/use-announcement';
import { spacing, typography } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { strings } from '../strings';
import type { DifficultyPickerViewModel } from '../selectors/difficulty-picker-view-model';

export type DifficultyPickerScreenProps = {
  readonly viewModel: DifficultyPickerViewModel;
  readonly loading: boolean;
  readonly generating: boolean;
  readonly error: string | null;
  readonly onNewGame: (difficulty: Difficulty) => void;
  readonly onContinue: (levelId: string) => void;
  readonly onHowToPlay: () => void;
  readonly onRetry: () => void;
  /** Shows the development-only Custom row under Hard and the Options row under Custom. */
  readonly showCustom: boolean;
  readonly onCustom: () => void;
  readonly onOptions: () => void;
};

/**
 * The difficulty picker. It renders a view model and forwards taps; its only state is the
 * difficulty waiting for the player to confirm that the game in progress may be replaced.
 */
export function DifficultyPickerScreen({
  viewModel,
  loading,
  generating,
  error,
  onNewGame,
  onContinue,
  onHowToPlay,
  onRetry,
  showCustom,
  onCustom,
  onOptions,
}: DifficultyPickerScreenProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [pendingDifficulty, setPendingDifficulty] = useState<Difficulty | null>(null);
  const { continueItem, options } = viewModel;
  const disabled = loading || generating;

  useAnnouncement(
    generating ? strings.picker.busy : error ? `${strings.picker.errorTitle}. ${error}` : null,
  );

  const chooseDifficulty = (difficulty: Difficulty) => {
    if (continueItem) {
      setPendingDifficulty(difficulty);
    } else {
      onNewGame(difficulty);
    }
  };

  const confirmReplace = () => {
    if (pendingDifficulty) {
      setPendingDifficulty(null);
      onNewGame(pendingDifficulty);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>{strings.appName}</Text>
          <Text style={styles.title}>{strings.picker.title}</Text>
          <Text style={styles.subtitle}>{strings.picker.subtitle}</Text>
        </View>

        {generating ? (
          <View style={styles.busyRow} testID="picker-busy">
            <ActivityIndicator color={theme.colors.accent} />
            <Text style={styles.busyText}>{strings.picker.busy}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox} testID="picker-error">
            <Text style={styles.errorTitle}>{strings.picker.errorTitle}</Text>
            <Text style={styles.errorBody}>{error}</Text>
            <SoundPressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={onRetry}
              testID="picker-retry"
              style={({ pressed }) => [styles.retryButton, pressed ? styles.pressed : null]}
            >
              <Text style={styles.retryText}>{strings.picker.retry}</Text>
            </SoundPressable>
          </View>
        ) : null}

        {continueItem ? (
          <SoundPressable
            accessibilityRole="button"
            accessibilityLabel={strings.picker.continue(continueItem.name)}
            accessibilityHint={strings.picker.continueHint}
            disabled={disabled}
            onPress={() => onContinue(continueItem.levelId)}
            testID="continue-button"
            style={({ pressed }) => [
              styles.continueCard,
              theme.shadows.floating,
              pressed ? styles.pressed : null,
              disabled ? styles.disabled : null,
            ]}
          >
            <View style={styles.rowText}>
              <Text style={styles.continueLabel}>{strings.picker.continue(continueItem.name)}</Text>
              <Text style={styles.continueHint}>{strings.picker.continueHint}</Text>
            </View>
            <Text style={styles.continueChevron}>›</Text>
          </SoundPressable>
        ) : null}

        <View style={styles.list}>
          {options.map((option) => (
            <PickerRow
              key={option.difficulty}
              testID={`difficulty-${option.difficulty}`}
              accessibilityLabel={`${option.name}, ${strings.picker.columns(option.columnCount)}`}
              name={option.name}
              meta={strings.picker.columns(option.columnCount)}
              disabled={disabled}
              onPress={() => chooseDifficulty(option.difficulty)}
            />
          ))}

          {showCustom ? (
            <PickerRow
              testID="custom-button"
              accessibilityLabel={strings.picker.customLabel}
              name={strings.picker.customName}
              meta={strings.picker.customMeta}
              disabled={disabled}
              onPress={onCustom}
            />
          ) : null}

          {showCustom ? (
            <PickerRow
              testID="options-button"
              accessibilityLabel={strings.picker.optionsLabel}
              name={strings.picker.optionsName}
              meta={strings.picker.optionsMeta}
              disabled={disabled}
              onPress={onOptions}
            />
          ) : null}
        </View>

        <SoundPressable
          accessibilityRole="button"
          onPress={onHowToPlay}
          testID="how-to-play-button"
          style={({ pressed }) => [styles.rulesButton, pressed ? styles.pressed : null]}
        >
          <Text style={styles.rulesButtonText}>{strings.picker.howToPlay}</Text>
        </SoundPressable>
      </ScrollView>

      <ConfirmModal
        visible={pendingDifficulty !== null}
        title={strings.picker.replaceTitle}
        body={strings.picker.replaceBody(continueItem?.name ?? '')}
        confirmLabel={strings.picker.replaceConfirm}
        cancelLabel={strings.picker.replaceCancel}
        onConfirm={confirmReplace}
        onCancel={() => setPendingDifficulty(null)}
        testID="replace-game-modal"
      />
    </SafeAreaView>
  );
}

type PickerRowProps = {
  readonly testID: string;
  readonly accessibilityLabel: string;
  readonly name: string;
  readonly meta: string;
  readonly disabled: boolean;
  readonly onPress: () => void;
};

/** One choosable row of the picker: a difficulty, or the development-only Custom settings. */
function PickerRow({ testID, accessibilityLabel, name, meta, disabled, onPress }: PickerRowProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <SoundPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.difficultyRow,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <View style={styles.rowText}>
        <Text style={styles.difficultyName}>{name}</Text>
        <Text style={styles.difficultyMeta}>{meta}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </SoundPressable>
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
    busyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    busyText: {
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
    rowText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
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
    difficultyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 64,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.panel,
      borderWidth: 1,
      borderColor: theme.colors.panelBorder,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    difficultyName: {
      color: theme.colors.textOnBackground,
      fontSize: 17,
      ...theme.fonts.bold,
    },
    difficultyMeta: {
      color: theme.colors.textOnBackgroundFaint,
      fontSize: 12,
      ...theme.fonts.regular,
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
    disabled: {
      opacity: 0.5,
    },
  });
