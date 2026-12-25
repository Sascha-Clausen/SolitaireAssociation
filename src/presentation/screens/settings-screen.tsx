import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { WordBankId } from '@/application/player-settings/word-banks';
import type { Language } from '@/domain/generation/word-bank';
import { Greeting } from '../components/greeting';
import { RoundIconButton } from '../components/round-icon-button';
import { SoundPressable } from '../components/sound-pressable';
import { SwitchRow } from '../components/switch-row';
import { CONTROL_ICONS } from '../icons/control-icons';
import { SymbolIcon } from '../icons/symbol-icon';
import type { PlayerSettingRow, SettingChoice } from '../selectors/options-view-model';
import { useStrings } from '../i18n/strings-context';
import { spacing, typography } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';

export type SettingsScreenProps = {
  readonly onBack: () => void;
  readonly sound: PlayerSettingRow;
  readonly onSoundChange: (enabled: boolean) => void;
  readonly dragHelp: PlayerSettingRow;
  readonly onDragHelpChange: (enabled: boolean) => void;
  readonly languages: readonly SettingChoice<Language>[];
  readonly onLanguageChoose: (language: Language) => void;
  readonly wordBanks: readonly SettingChoice<WordBankId>[];
  readonly onWordBankChoose: (wordBank: WordBankId) => void;
  readonly wordBankNoticeVisible: boolean;
  readonly themes: readonly SettingChoice[];
  readonly onThemeChoose: (themeId: string) => void;
  /** Opens the Advanced settings (`docs/game-rules.md` §12.4). */
  readonly onAdvanced: () => void;
};

/**
 * The player's Settings screen: every player setting (`docs/game-rules.md` §12.7), in the shell of
 * the Advanced settings (round Back button, title, scrolling rows), with the greeting above the title.
 */
export function SettingsScreen({
  onBack,
  sound,
  onSoundChange,
  dragHelp,
  onDragHelpChange,
  languages,
  onLanguageChoose,
  wordBanks,
  onWordBankChoose,
  wordBankNoticeVisible,
  themes,
  onThemeChoose,
  onAdvanced,
}: SettingsScreenProps) {
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <RoundIconButton icon={CONTROL_ICONS.back} onPress={onBack} testID="settings-back" />

        <Greeting />
        <Text style={styles.title} testID="settings-title">
          {strings.settings.title}
        </Text>

        <SwitchRow
          label={sound.label}
          valueText={sound.valueText}
          // The switch is on while it can still be turned off.
          on={sound.canDecrement}
          testID="settings-sound-switch"
          onPress={() => onSoundChange(!sound.canDecrement)}
        />
        <SwitchRow
          label={dragHelp.label}
          valueText={dragHelp.valueText}
          on={dragHelp.canDecrement}
          testID="settings-drag-help-switch"
          onPress={() => onDragHelpChange(!dragHelp.canDecrement)}
        />

        <ChoiceGroup
          label={strings.settings.language.label}
          choices={languages}
          onChoose={onLanguageChoose}
          testID="settings-language"
        />
        <ChoiceGroup
          label={strings.settings.wordBank.label}
          choices={wordBanks}
          onChoose={onWordBankChoose}
          testID="settings-word-bank"
        />
        {wordBankNoticeVisible ? (
          <View style={styles.noticeRow} testID="settings-word-bank-notice">
            <SymbolIcon
              testID="settings-word-bank-notice-icon"
              android={CONTROL_ICONS.info.android}
              ios={CONTROL_ICONS.info.ios}
              size={20}
              color={theme.colors.textOnBackground}
              fallback={<Text style={styles.notice}>{CONTROL_ICONS.info.text}</Text>}
            />
            <Text style={[styles.notice, styles.noticeText]}>
              {strings.settings.wordBankNotice}
            </Text>
          </View>
        ) : null}

        <ChoiceGroup
          label={strings.settings.theme}
          choices={themes}
          onChoose={onThemeChoose}
          testID="settings-theme"
        />

        <SoundPressable
          onPress={onAdvanced}
          testID="settings-advanced-button"
          style={({ pressed }) => [styles.advancedButton, pressed ? styles.pressed : null]}
        >
          <Text style={styles.advancedLabel}>{strings.advancedSettings.title}</Text>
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
    pressed: {
      opacity: 0.82,
    },
    noticeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    notice: {
      color: theme.colors.textOnBackground,
      fontSize: 14,
      ...theme.fonts.bold,
      ...theme.backgroundTextShadow,
    },
    noticeText: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      color: theme.colors.textOnBackground,
      fontSize: typography.title.fontSize,
      ...theme.fonts.heavy,
      ...theme.backgroundTextShadow,
    },
    /** An outline with no fill, so it weighs less than the settings above it. */
    advancedButton: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      gap: spacing.sm,
      minHeight: 44,
      marginTop: spacing.sm,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      borderColor: theme.colors.textOnBackgroundFaint,
      paddingHorizontal: spacing.lg,
    },
    advancedLabel: {
      flexShrink: 1,
      color: theme.colors.textOnBackground,
      fontSize: 14,
      ...theme.fonts.medium,
      ...theme.backgroundTextShadow,
    },
    chevron: {
      color: theme.colors.textOnBackground,
      fontSize: 18,
      lineHeight: 20,
      ...theme.backgroundTextShadow,
    },
    label: {
      color: theme.colors.textOnBackground,
      fontSize: 16,
      ...theme.fonts.bold,
      ...theme.backgroundTextShadow,
    },
    choiceGroup: {
      gap: spacing.md,
    },
    choices: {
      gap: spacing.sm,
    },
    choice: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.backgroundButton,
      borderWidth: 2,
      borderColor: theme.colors.buttonSecondaryBorder,
    },
    choiceSelected: {
      borderColor: theme.colors.buttonPrimary,
    },
    choiceName: {
      color: theme.colors.textOnBackground,
      fontSize: 15,
      ...theme.fonts.medium,
    },
    choiceNameSelected: {
      ...theme.fonts.bold,
    },
  });

type ChoiceGroupProps<Id extends string> = {
  readonly label: string;
  readonly choices: readonly SettingChoice<Id>[];
  readonly onChoose: (id: Id) => void;
  /** The group's test ID; each button adds `-<id>`. */
  readonly testID: string;
};

/** A setting with a few named values: its label and one button per value, the one in use marked. */
function ChoiceGroup<Id extends string>({
  label,
  choices,
  onChoose,
  testID,
}: ChoiceGroupProps<Id>) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.choiceGroup} testID={testID}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {choices.map((choice) => (
          <SoundPressable
            key={choice.id}
            testID={`${testID}-${choice.id}`}
            onPress={() => onChoose(choice.id)}
            style={[styles.choice, choice.selected ? styles.choiceSelected : null]}
          >
            <Text style={[styles.choiceName, choice.selected ? styles.choiceNameSelected : null]}>
              {choice.selected ? `✓ ${choice.name}` : choice.name}
            </Text>
          </SoundPressable>
        ))}
      </View>
    </View>
  );
}
