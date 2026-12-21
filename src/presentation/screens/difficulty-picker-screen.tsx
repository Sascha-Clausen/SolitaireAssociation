import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { AppTitle } from '../components/app-title';
import { ConfirmModal } from '../components/confirm-modal';
import { SoundPressable } from '../components/sound-pressable';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { devStrings } from '../i18n/dev-strings';
import { useStrings } from '../i18n/strings-context';
import type { DifficultyPickerViewModel } from '../selectors/difficulty-picker-view-model';

export type DifficultyPickerScreenProps = {
  readonly viewModel: DifficultyPickerViewModel;
  readonly loading: boolean;
  readonly generating: boolean;
  readonly error: string | null;
  readonly onNewGame: (difficulty: Difficulty) => void;
  readonly onContinue: (levelId: string) => void;
  readonly onRetry: () => void;
  /** Shows the Developer options row under Settings; development tools only. */
  readonly showDevOptions: boolean;
  /** Opens the Custom game screen (`docs/game-rules.md` §12.3); every build. */
  readonly onCustom: () => void;
  readonly onOptions: () => void;
  /** Opens the Settings screen (`docs/game-rules.md` §12.7) from the Settings row; every build. */
  readonly onSettings: () => void;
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
  onRetry,
  showDevOptions,
  onCustom,
  onOptions,
  onSettings,
}: DifficultyPickerScreenProps) {
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [pendingDifficulty, setPendingDifficulty] = useState<Difficulty | null>(null);
  const { continueItem, options } = viewModel;
  const disabled = loading || generating;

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
        <AppTitle />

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
            <Text style={styles.continueLabel}>{strings.picker.continue(continueItem.name)}</Text>
            <Text style={styles.continueChevron}>›</Text>
          </SoundPressable>
        ) : null}

        <View style={styles.list}>
          {options.map((option) => (
            <PickerRow
              key={option.difficulty}
              testID={`difficulty-${option.difficulty}`}
              name={option.name}
              disabled={disabled}
              onPress={() => chooseDifficulty(option.difficulty)}
            />
          ))}

          <PickerRow
            testID="custom-button"
            name={strings.picker.customName}
            disabled={disabled}
            onPress={onCustom}
          />

          <PickerRow
            testID="picker-settings-button"
            name={strings.picker.settingsName}
            disabled={false}
            onPress={onSettings}
          />

          {showDevOptions ? (
            <PickerRow
              testID="options-button"
              faint
              name={devStrings.picker.optionsName}
              disabled={disabled}
              onPress={onOptions}
            />
          ) : null}
        </View>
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
  readonly name: string;
  readonly disabled: boolean;
  readonly onPress: () => void;
  /** A development row: paler, so it weighs less than the player's rows. */
  readonly faint?: boolean;
};

/** One choosable row of the picker: a difficulty, Custom game, Settings or Developer options. */
function PickerRow({ testID, name, disabled, onPress, faint = false }: PickerRowProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <SoundPressable
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.difficultyRow,
        faint ? styles.faintRow : null,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <Text style={styles.difficultyName}>{name}</Text>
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
      minHeight: 64,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.buttonPrimary,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      gap: spacing.md,
    },
    continueLabel: {
      flex: 1,
      minWidth: 0,
      color: theme.colors.buttonPrimaryText,
      fontSize: 20,
      ...theme.fonts.heavy,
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
    faintRow: {
      minHeight: 52,
      backgroundColor: 'transparent',
      opacity: 0.6,
    },
    difficultyName: {
      flex: 1,
      minWidth: 0,
      color: theme.colors.textOnBackground,
      fontSize: 20,
      ...theme.fonts.bold,
    },
    chevron: {
      color: theme.colors.textOnBackgroundFaint,
      fontSize: 26,
      lineHeight: 28,
    },
    pressed: {
      opacity: 0.82,
    },
    disabled: {
      opacity: 0.5,
    },
  });
