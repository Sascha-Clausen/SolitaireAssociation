import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { ConfirmModal } from '../components/confirm-modal';
import { SoundPressable } from '../components/sound-pressable';
import { useAnnouncement } from '../hooks/use-announcement';
import { colors, radii, shadows, spacing, typography } from '../theme';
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
            <ActivityIndicator color={colors.gold} />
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
              shadows.floating,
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
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  busyText: {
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
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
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
  difficultyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 64,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  difficultyName: {
    color: colors.textOnDark,
    fontSize: 17,
    fontWeight: '700',
  },
  difficultyMeta: {
    color: 'rgba(255, 255, 255, 0.62)',
    fontSize: 12,
    fontWeight: '500',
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
  disabled: {
    opacity: 0.5,
  },
});
