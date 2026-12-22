import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CustomSettingKey } from '@/domain/generation/custom-settings';
import { ConfirmModal } from '../components/confirm-modal';
import { ResetButton } from '../components/reset-button';
import { RoundIconButton } from '../components/round-icon-button';
import { SoundPressable } from '../components/sound-pressable';
import { StepperRow } from '../components/stepper-row';
import { CONTROL_ICONS } from '../icons/control-icons';
import type { CustomSettingsViewModel } from '../selectors/custom-settings-view-model';
import { spacing, typography } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { useStrings } from '../i18n/strings-context';

export type CustomSettingsScreenProps = {
  readonly viewModel: CustomSettingsViewModel;
  /** True until the saved values have been read. */
  readonly loading: boolean;
  /** Moves one setting a step up (1) or down (-1). */
  readonly onStep: (key: CustomSettingKey, direction: 1 | -1) => void;
  /** Restores every starting value; the screen has asked first. */
  readonly onReset: () => void;
  readonly onGenerate: () => void;
  readonly onBack: () => void;
  /** True while a level is being searched for. */
  readonly generating: boolean;
  /** Why the last search failed, or `null`. */
  readonly error: string | null;
};

/**
 * The Custom game screen. It renders the view model: one stepper row per setting, showing its value
 * with its unit, in two sections with Reset to defaults below them, and below the scrolling list the
 * pinned Start game button with its search status. It holds no settings of its own.
 */
export function CustomSettingsScreen({
  viewModel,
  loading,
  onStep,
  onReset,
  onGenerate,
  onBack,
  generating,
  error,
}: CustomSettingsScreenProps) {
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  // The two dialogs are the only state the screen keeps. Only a game in progress asks before Start.
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [resetVisible, setResetVisible] = useState(false);
  const locked = loading || generating;

  const requestGenerate = () => {
    if (viewModel.inProgressName !== null) {
      setConfirmVisible(true);
    } else {
      onGenerate();
    }
  };

  const confirmGenerate = () => {
    setConfirmVisible(false);
    onGenerate();
  };

  const confirmReset = () => {
    setResetVisible(false);
    onReset();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        testID="custom-scroll"
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <RoundIconButton icon={CONTROL_ICONS.back} onPress={onBack} testID="custom-back" />

        <View style={styles.hero}>
          <Text style={styles.title}>{strings.custom.title}</Text>
          <Text style={styles.subtitle}>{strings.custom.subtitle}</Text>
        </View>

        {viewModel.sections.map((section) => (
          <View key={section.id} style={styles.list} testID={`custom-section-${section.id}`}>
            {section.title === null ? null : (
              <Text style={styles.sectionTitle}>{section.title}</Text>
            )}
            {section.rows.map((row) => (
              <StepperRow
                key={row.key}
                label={row.label}
                valueText={row.valueText}
                help={row.help ?? undefined}
                canDecrement={row.canDecrement}
                canIncrement={row.canIncrement}
                disabled={locked}
                onStep={(direction) => onStep(row.key, direction)}
                testID={`custom-${row.key}`}
              />
            ))}
          </View>
        ))}

        <ResetButton
          label={strings.custom.reset}
          disabled={locked || !viewModel.canReset}
          onPress={() => setResetVisible(true)}
          testID="custom-reset"
        />
      </ScrollView>

      <View style={styles.footer} testID="custom-footer">
        {generating ? (
          <View style={styles.busyRow} testID="custom-busy">
            <ActivityIndicator color={theme.colors.accent} />
            <Text style={styles.busyText}>{strings.custom.busy}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox} testID="custom-error">
            <Text style={styles.errorTitle}>{strings.custom.errorTitle}</Text>
            <Text style={styles.errorBody}>{error}</Text>
          </View>
        ) : null}

        <SoundPressable
          disabled={locked}
          onPress={requestGenerate}
          testID="custom-generate"
          style={({ pressed }) => [
            styles.generateButton,
            pressed ? styles.pressed : null,
            locked ? styles.disabled : null,
          ]}
        >
          <Text style={styles.generateText}>{strings.custom.generate}</Text>
        </SoundPressable>
      </View>

      <ConfirmModal
        visible={confirmVisible}
        title={strings.picker.replaceTitle}
        body={strings.picker.replaceBody(viewModel.inProgressName ?? '')}
        confirmLabel={strings.picker.replaceConfirm}
        cancelLabel={strings.picker.replaceCancel}
        onConfirm={confirmGenerate}
        onCancel={() => setConfirmVisible(false)}
        testID="replace-game-modal"
      />

      <ConfirmModal
        visible={resetVisible}
        title={strings.custom.resetTitle}
        body={strings.custom.resetBody}
        confirmLabel={strings.custom.resetConfirm}
        cancelLabel={strings.custom.resetCancel}
        onConfirm={confirmReset}
        onCancel={() => setResetVisible(false)}
        testID="reset-custom-modal"
      />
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
      paddingBottom: spacing.lg,
      gap: spacing.lg,
    },
    footer: {
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      backgroundColor: theme.colors.actionBar,
      borderTopWidth: 1,
      borderTopColor: theme.colors.actionBarBorder,
    },
    hero: {
      gap: spacing.xs,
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
    list: {
      gap: spacing.sm,
    },
    sectionTitle: {
      color: theme.colors.accentOnBackground,
      fontSize: 13,
      ...theme.fonts.heavy,
      letterSpacing: 0.8,
      textTransform: 'uppercase',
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
    generateButton: {
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.buttonPrimary,
      paddingHorizontal: spacing.lg,
    },
    generateText: {
      color: theme.colors.buttonPrimaryText,
      fontSize: 17,
      ...theme.fonts.heavy,
    },
    pressed: {
      opacity: 0.82,
    },
    disabled: {
      opacity: 0.5,
    },
  });
