import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AppOptionKey } from '@/application/options/app-options';
import { ConfirmModal } from '../components/confirm-modal';
import { SoundPressable } from '../components/sound-pressable';
import { StepperRow } from '../components/stepper-row';
import type { OptionsViewModel, PlayerSettingRow } from '../selectors/options-view-model';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { strings } from '../strings';

export type OptionsScreenProps = {
  readonly viewModel: OptionsViewModel;
  readonly onStep: (key: AppOptionKey, direction: 1 | -1) => void;
  readonly sound: PlayerSettingRow;
  readonly onSoundStep: (direction: 1 | -1) => void;
  readonly board: PlayerSettingRow;
  readonly onBoardStep: (direction: 1 | -1) => void;
  readonly dragHelp: PlayerSettingRow;
  readonly onDragHelpStep: (direction: 1 | -1) => void;
  readonly onReset: () => void;
  readonly onBack: () => void;
};

/**
 * The development-only Options (`docs/game-rules.md` §12.4), styled like the Custom settings: one
 * stepper row per option, grouped in sections, and Reset to defaults. Its only state is whether
 * the reset dialog is open.
 */
export function OptionsScreen({
  viewModel,
  onStep,
  sound,
  onSoundStep,
  board,
  onBoardStep,
  dragHelp,
  onDragHelpStep,
  onReset,
  onBack,
}: OptionsScreenProps) {
  const styles = useThemedStyles(makeStyles);
  const [confirmVisible, setConfirmVisible] = useState(false);

  const confirmReset = () => {
    setConfirmVisible(false);
    onReset();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SoundPressable
          accessibilityRole="button"
          onPress={onBack}
          testID="options-back"
          style={({ pressed }) => [styles.backButton, pressed ? styles.pressed : null]}
        >
          <Text style={styles.backText}>{strings.options.back}</Text>
        </SoundPressable>

        <View style={styles.hero}>
          <Text style={styles.title}>{strings.options.title}</Text>
          <Text style={styles.subtitle}>{strings.options.subtitle}</Text>
        </View>

        {viewModel.sections.map((section) => (
          <View key={section.title} style={styles.list}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              {section.title}
            </Text>
            {section.rows.map((row) => (
              <StepperRow
                key={row.key}
                label={row.label}
                valueText={row.valueText}
                canDecrement={row.canDecrement}
                canIncrement={row.canIncrement}
                disabled={false}
                onStep={(direction) => onStep(row.key, direction)}
                testID={`option-${row.key}`}
              />
            ))}
          </View>
        ))}

        <View style={styles.list}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {strings.options.sections.sound}
          </Text>
          <StepperRow
            label={sound.label}
            valueText={sound.valueText}
            canDecrement={sound.canDecrement}
            canIncrement={sound.canIncrement}
            disabled={false}
            onStep={onSoundStep}
            testID="option-soundEnabled"
          />
          <StepperRow
            label={board.label}
            valueText={board.valueText}
            canDecrement={board.canDecrement}
            canIncrement={board.canIncrement}
            disabled={false}
            onStep={onBoardStep}
            testID="option-boardStyle"
          />
          <StepperRow
            label={dragHelp.label}
            valueText={dragHelp.valueText}
            canDecrement={dragHelp.canDecrement}
            canIncrement={dragHelp.canIncrement}
            disabled={false}
            onStep={onDragHelpStep}
            testID="option-dragHelp"
          />
        </View>

        <SoundPressable
          accessibilityRole="button"
          onPress={() => setConfirmVisible(true)}
          testID="options-reset"
          style={({ pressed }) => [styles.resetButton, pressed ? styles.pressed : null]}
        >
          <Text style={styles.resetText}>{strings.options.reset}</Text>
        </SoundPressable>
      </ScrollView>

      <ConfirmModal
        visible={confirmVisible}
        title={strings.options.resetTitle}
        body={strings.options.resetBody}
        confirmLabel={strings.options.resetConfirm}
        cancelLabel={strings.options.resetCancel}
        onConfirm={confirmReset}
        onCancel={() => setConfirmVisible(false)}
        testID="reset-options-modal"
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
      paddingBottom: spacing.xxl,
      gap: spacing.lg,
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
    resetButton: {
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      borderColor: theme.colors.accent,
      paddingHorizontal: spacing.lg,
      backgroundColor: theme.colors.backgroundButton,
    },
    resetText: {
      color: theme.colors.accent,
      fontSize: 17,
      ...theme.fonts.heavy,
    },
    pressed: {
      opacity: 0.82,
    },
  });
