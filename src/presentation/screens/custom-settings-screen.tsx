import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CustomSettingKey } from '@/domain/generation/custom-settings';
import { ConfirmModal } from '../components/confirm-modal';
import { SoundPressable } from '../components/sound-pressable';
import { StepperRow } from '../components/stepper-row';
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
  readonly onGenerate: () => void;
  readonly onBack: () => void;
  /** True while a level is being searched for. */
  readonly generating: boolean;
  /** Why the last search failed, or `null`. */
  readonly error: string | null;
};

/**
 * The Custom game screen. It renders the view model: one stepper row per setting, showing its value
 * with its unit, and below the scrolling list the pinned Start game button with its search status. It
 * holds no settings of its own.
 */
export function CustomSettingsScreen({
  viewModel,
  loading,
  onStep,
  onGenerate,
  onBack,
  generating,
  error,
}: CustomSettingsScreenProps) {
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Only a game in progress asks first; this is the one piece of state the screen keeps.
  const [confirmVisible, setConfirmVisible] = useState(false);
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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        testID="custom-scroll"
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SoundPressable
          onPress={onBack}
          testID="custom-back"
          style={({ pressed }) => [styles.backButton, pressed ? styles.pressed : null]}
        >
          <Text style={styles.backText}>{strings.custom.back}</Text>
        </SoundPressable>

        <View style={styles.hero}>
          <Text style={styles.title}>{strings.custom.title}</Text>
          <Text style={styles.subtitle}>{strings.custom.subtitle}</Text>
        </View>

        <View style={styles.list}>
          {viewModel.rows.map((row) => (
            <StepperRow
              key={row.key}
              label={row.label}
              valueText={row.valueText}
              canDecrement={row.canDecrement}
              canIncrement={row.canIncrement}
              disabled={locked}
              onStep={(direction) => onStep(row.key, direction)}
              testID={`custom-${row.key}`}
            />
          ))}
        </View>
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
    backButton: {
      alignSelf: 'flex-start',
      minHeight: 44,
      justifyContent: 'center',
    },
    backText: {
      color: theme.colors.accentOnBackground,
      fontSize: 16,
      ...theme.fonts.bold,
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
