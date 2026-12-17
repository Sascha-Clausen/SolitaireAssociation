import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ThemeChoice } from '../hooks/use-settings-sheet';
import type { PlayerSettingRow } from '../selectors/options-view-model';
import { strings } from '../strings';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';
import { SoundPressable } from './sound-pressable';
import { StepperRow } from './stepper-row';

export type SettingsModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly sound: PlayerSettingRow;
  readonly onSoundChange: (enabled: boolean) => void;
  readonly dragHelp: PlayerSettingRow;
  readonly onDragHelpChange: (enabled: boolean) => void;
  readonly board: PlayerSettingRow;
  readonly onBoardStep: (direction: 1 | -1) => void;
  readonly wordBank: PlayerSettingRow;
  readonly onWordBankStep: (direction: 1 | -1) => void;
  readonly wordBankNoticeVisible: boolean;
  readonly themes: readonly ThemeChoice[];
  readonly onThemeChoose: (themeId: string) => void;
};

/** The player's Settings sheet: every player setting (`docs/game-rules.md` §12.7). */
export function SettingsModal({
  visible,
  onClose,
  sound,
  onSoundChange,
  dragHelp,
  onDragHelpChange,
  board,
  onBoardStep,
  wordBank,
  onWordBankStep,
  wordBankNoticeVisible,
  themes,
  onThemeChoose,
}: SettingsModalProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <OverlayFrame visible={visible} onClose={onClose} testID="settings-modal">
      <Text style={styles.title}>{strings.settings.title}</Text>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <SwitchRow
          row={sound}
          testID="settings-sound-switch"
          onPress={() => onSoundChange(!sound.canDecrement)}
        />
        <SwitchRow
          row={dragHelp}
          testID="settings-drag-help-switch"
          onPress={() => onDragHelpChange(!dragHelp.canDecrement)}
        />

        <StepperRow
          label={board.label}
          valueText={board.valueText}
          canDecrement={board.canDecrement}
          canIncrement={board.canIncrement}
          disabled={false}
          onStep={onBoardStep}
          testID="settings-board"
        />
        <StepperRow
          label={wordBank.label}
          valueText={wordBank.valueText}
          canDecrement={wordBank.canDecrement}
          canIncrement={wordBank.canIncrement}
          disabled={false}
          onStep={onWordBankStep}
          testID="settings-word-bank"
        />
        {wordBankNoticeVisible ? (
          <View style={styles.noticeBox} testID="settings-word-bank-notice">
            <Text style={styles.notice}>{strings.settings.wordBankNotice}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>{strings.settings.theme}</Text>
        <View style={styles.themes}>
          {themes.map((choice) => (
            <SoundPressable
              key={choice.id}
              testID={`settings-theme-${choice.id}`}
              onPress={() => onThemeChoose(choice.id)}
              style={[styles.themeChoice, choice.selected ? styles.themeChoiceSelected : null]}
            >
              <Text style={[styles.themeName, choice.selected ? styles.themeNameSelected : null]}>
                {choice.selected ? `✓ ${choice.name}` : choice.name}
              </Text>
            </SoundPressable>
          ))}
        </View>
      </ScrollView>

      <DialogButton
        label={strings.settings.close}
        tone="primary"
        onPress={onClose}
        testID="settings-close-button"
      />
    </OverlayFrame>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    scroll: {
      flexGrow: 0,
    },
    scrollContent: {
      gap: spacing.md,
    },
    noticeBox: {
      borderRadius: theme.radii.md,
      borderWidth: 2,
      borderColor: theme.colors.buttonPrimary,
      backgroundColor: theme.colors.buttonSecondary,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    notice: {
      color: theme.colors.buttonSecondaryText,
      fontSize: 14,
      textAlign: 'center',
      ...theme.fonts.bold,
    },
    title: {
      color: theme.colors.dialogText,
      fontSize: typography.heading.fontSize,
      textAlign: 'center',
      ...theme.fonts.bold,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    label: {
      color: theme.colors.dialogText,
      fontSize: 16,
      ...theme.fonts.bold,
    },
    switch: {
      minWidth: 72,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.buttonSecondary,
      borderWidth: 1,
      borderColor: theme.colors.buttonSecondaryBorder,
    },
    switchOn: {
      backgroundColor: theme.colors.buttonPrimary,
    },
    switchText: {
      color: theme.colors.buttonSecondaryText,
      fontSize: 15,
      ...theme.fonts.bold,
    },
    switchTextOn: {
      color: theme.colors.buttonPrimaryText,
    },
    themes: {
      gap: spacing.sm,
    },
    themeChoice: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.buttonSecondary,
      borderWidth: 2,
      borderColor: theme.colors.buttonSecondaryBorder,
    },
    themeChoiceSelected: {
      borderColor: theme.colors.buttonPrimary,
    },
    themeName: {
      color: theme.colors.buttonSecondaryText,
      fontSize: 15,
      ...theme.fonts.medium,
    },
    themeNameSelected: {
      ...theme.fonts.bold,
    },
  });

type SwitchRowProps = {
  readonly row: PlayerSettingRow;
  readonly testID: string;
  readonly onPress: () => void;
};

/** An On/Off setting: its label and a pill that flips it. */
function SwitchRow({ row, testID, onPress }: SwitchRowProps) {
  const styles = useThemedStyles(makeStyles);
  // The switch is on while it can still be turned off.
  const on = row.canDecrement;
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{row.label}</Text>
      <SoundPressable
        testID={testID}
        onPress={onPress}
        style={[styles.switch, on ? styles.switchOn : null]}
      >
        <Text style={[styles.switchText, on ? styles.switchTextOn : null]}>{row.valueText}</Text>
      </SoundPressable>
    </View>
  );
}
