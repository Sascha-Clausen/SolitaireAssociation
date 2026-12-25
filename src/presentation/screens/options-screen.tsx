import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { WordBankId } from '@/application/player-settings/word-banks';
import type { AppOptionKey } from '@/presentation/options/app-options';
import { ChoiceGroup } from '../components/choice-group';
import { ConfirmModal } from '../components/confirm-modal';
import { ResetButton } from '../components/reset-button';
import { RoundIconButton } from '../components/round-icon-button';
import { SoundPressable } from '../components/sound-pressable';
import { StepperRow } from '../components/stepper-row';
import { SwitchRow } from '../components/switch-row';
import { WordBankNotice } from '../components/word-bank-notice';
import { CONTROL_ICONS } from '../icons/control-icons';
import type {
  OptionsViewModel,
  PlayerSettingRow,
  SettingChoice,
} from '../selectors/options-view-model';
import { lastSoundError } from '../sound/sound-errors';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { useStrings } from '../i18n/strings-context';

export type OptionsScreenProps = {
  readonly viewModel: OptionsViewModel;
  readonly onStep: (key: AppOptionKey, direction: 1 | -1) => void;
  /** Drag help and Word bank are player settings that this screen shows (ADR-0057). */
  readonly dragHelp: PlayerSettingRow;
  readonly onDragHelpChange: (enabled: boolean) => void;
  readonly wordBanks: readonly SettingChoice<WordBankId>[];
  readonly onWordBankChoose: (wordBank: WordBankId) => void;
  readonly wordBankNoticeVisible: boolean;
  readonly onReset: () => void;
  readonly onBack: () => void;
  /** Opens the Throw lab, from the end of the Drag section. */
  readonly onThrowLab: () => void;
};

/**
 * The Advanced settings (`docs/game-rules.md` §12.4), styled like the Custom settings: one
 * stepper row per option, grouped in sections, with Word bank first in Generation and Drag help first
 * in Drag, and Reset to defaults. The last line
 * shows the latest sound failure, as it was when the screen opened.
 */
export function OptionsScreen({
  viewModel,
  onStep,
  dragHelp,
  onDragHelpChange,
  wordBanks,
  onWordBankChoose,
  wordBankNoticeVisible,
  onReset,
  onBack,
  onThrowLab,
}: OptionsScreenProps) {
  const { advancedSettings: strings, settings, throwLab } = useStrings();
  const styles = useThemedStyles(makeStyles);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [soundError] = useState(lastSoundError);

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
        <RoundIconButton icon={CONTROL_ICONS.back} onPress={onBack} testID="options-back" />

        <View style={styles.hero}>
          <Text style={styles.title}>{strings.title}</Text>
          <Text style={styles.subtitle}>{strings.subtitle}</Text>
        </View>

        {viewModel.sections.map((section) => (
          <View key={section.id} style={styles.list}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.id === 'generation' ? (
              <ChoiceGroup
                label={settings.wordBank.label}
                choices={wordBanks}
                onChoose={onWordBankChoose}
                testID="options-word-bank"
              />
            ) : null}
            {section.id === 'generation' && wordBankNoticeVisible ? (
              <WordBankNotice testID="options-word-bank-notice" />
            ) : null}
            {section.id === 'drag' ? (
              <SwitchRow
                label={dragHelp.label}
                valueText={dragHelp.valueText}
                // The switch is on while it can still be turned off.
                on={dragHelp.canDecrement}
                testID="options-drag-help-switch"
                onPress={() => onDragHelpChange(!dragHelp.canDecrement)}
              />
            ) : null}
            {section.rows.map((row) => (
              <StepperRow
                key={row.key}
                label={row.label}
                valueText={row.valueText}
                canDecrement={row.canDecrement}
                canIncrement={row.canIncrement}
                disabled={false}
                onStep={(direction) => onStep(row.key, direction)}
                tapSound={!section.previewsSound}
                testID={`option-${row.key}`}
              />
            ))}
            {section.id === 'drag' ? (
              <SoundPressable
                onPress={onThrowLab}
                testID="options-throw-lab"
                style={({ pressed }) => [styles.linkRow, pressed ? styles.pressed : null]}
              >
                <Text style={styles.linkLabel}>{throwLab.title}</Text>
                <Text style={styles.chevron}>›</Text>
              </SoundPressable>
            ) : null}
          </View>
        ))}

        <ResetButton
          label={strings.reset}
          onPress={() => setConfirmVisible(true)}
          testID="options-reset"
        />

        <Text testID="options-sound-error" style={styles.subtitle}>
          {strings.lastSoundError(soundError)}
        </Text>
      </ScrollView>

      <ConfirmModal
        visible={confirmVisible}
        title={strings.resetTitle}
        body={strings.resetBody}
        confirmLabel={strings.resetConfirm}
        cancelLabel={strings.resetCancel}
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
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      minHeight: 64,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.panel,
      borderWidth: 1,
      borderColor: theme.colors.panelBorder,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    linkLabel: {
      flex: 1,
      minWidth: 0,
      color: theme.colors.textOnBackground,
      fontSize: 16,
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
    sectionTitle: {
      color: theme.colors.accentOnBackground,
      fontSize: 13,
      ...theme.fonts.heavy,
      letterSpacing: 0.8,
      textTransform: 'uppercase',
      ...theme.backgroundTextShadow,
    },
  });
