import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SoundPressable } from '../components/sound-pressable';
import { StepperRow } from '../components/stepper-row';
import type { ThemeChoice } from '../hooks/use-settings-screen';
import type { PlayerSettingRow } from '../selectors/options-view-model';
import { useStrings } from '../i18n/strings-context';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';

export type SettingsScreenProps = {
  readonly onBack: () => void;
  readonly sound: PlayerSettingRow;
  readonly onSoundChange: (enabled: boolean) => void;
  readonly dragHelp: PlayerSettingRow;
  readonly onDragHelpChange: (enabled: boolean) => void;
  readonly language: PlayerSettingRow;
  readonly onLanguageStep: (direction: 1 | -1) => void;
  readonly wordBank: PlayerSettingRow;
  readonly onWordBankStep: (direction: 1 | -1) => void;
  readonly wordBankNoticeVisible: boolean;
  readonly themes: readonly ThemeChoice[];
  readonly onThemeChoose: (themeId: string) => void;
  /** Opens the Advanced settings (`docs/game-rules.md` §12.4). */
  readonly onAdvanced: () => void;
};

/**
 * The player's Settings screen: every player setting (`docs/game-rules.md` §12.7), in the shell of
 * the Advanced settings (Back header, title, scrolling rows).
 */
export function SettingsScreen({
  onBack,
  sound,
  onSoundChange,
  dragHelp,
  onDragHelpChange,
  language,
  onLanguageStep,
  wordBank,
  onWordBankStep,
  wordBankNoticeVisible,
  themes,
  onThemeChoose,
  onAdvanced,
}: SettingsScreenProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <SoundPressable
          onPress={onBack}
          testID="settings-back"
          style={({ pressed }) => [styles.backButton, pressed ? styles.pressed : null]}
        >
          <Text style={styles.backText}>{strings.settings.back}</Text>
        </SoundPressable>

        <Text style={styles.title}>{strings.settings.title}</Text>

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
          label={language.label}
          valueText={language.valueText}
          canDecrement={language.canDecrement}
          canIncrement={language.canIncrement}
          disabled={false}
          onStep={onLanguageStep}
          testID="settings-language"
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

        <SoundPressable
          onPress={onAdvanced}
          testID="settings-advanced-button"
          style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
        >
          <Text style={styles.rowLabel}>{strings.advancedSettings.title}</Text>
          <Text style={styles.chevron}>›</Text>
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
    scrollContent: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xxl,
      gap: spacing.md,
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
    pressed: {
      opacity: 0.82,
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
      color: theme.colors.textOnBackground,
      fontSize: typography.title.fontSize,
      ...theme.fonts.heavy,
      ...theme.backgroundTextShadow,
    },
    row: {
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
    rowLabel: {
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
    label: {
      color: theme.colors.textOnBackground,
      fontSize: 16,
      ...theme.fonts.bold,
      ...theme.backgroundTextShadow,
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

/** An On/Off setting on a panel like `StepperRow`'s: its label and a pill that flips it. */
function SwitchRow({ row, testID, onPress }: SwitchRowProps) {
  const styles = useThemedStyles(makeStyles);
  // The switch is on while it can still be turned off.
  const on = row.canDecrement;
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{row.label}</Text>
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
