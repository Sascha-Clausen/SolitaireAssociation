import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Language } from '@/domain/generation/word-bank';
import { ChoiceGroup } from '../components/choice-group';
import { Greeting } from '../components/greeting';
import { RoundIconButton } from '../components/round-icon-button';
import { SoundPressable } from '../components/sound-pressable';
import { SwitchRow } from '../components/switch-row';
import { WordBankNotice } from '../components/word-bank-notice';
import { CONTROL_ICONS } from '../icons/control-icons';
import type { PlayerSettingRow, SettingChoice } from '../selectors/options-view-model';
import { useStrings } from '../i18n/strings-context';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';

export type SettingsScreenProps = {
  readonly onBack: () => void;
  readonly sound: PlayerSettingRow;
  readonly onSoundChange: (enabled: boolean) => void;
  readonly languages: readonly SettingChoice<Language>[];
  readonly onLanguageChoose: (language: Language) => void;
  readonly wordBankNoticeVisible: boolean;
  readonly themes: readonly SettingChoice[];
  readonly onThemeChoose: (themeId: string) => void;
  /** Opens the Advanced settings (`docs/game-rules.md` §12.4). */
  readonly onAdvanced: () => void;
};

/**
 * The player's Settings screen: Sound, Language and Theme (`docs/game-rules.md` §12.7), in the shell of
 * the Advanced settings (round Back button, title, scrolling rows), with the greeting above the title.
 */
export function SettingsScreen({
  onBack,
  sound,
  onSoundChange,
  languages,
  onLanguageChoose,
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

        <ChoiceGroup
          label={strings.settings.language.label}
          choices={languages}
          onChoose={onLanguageChoose}
          testID="settings-language"
        />
        {wordBankNoticeVisible ? <WordBankNotice testID="settings-word-bank-notice" /> : null}

        <ChoiceGroup
          label={strings.settings.theme}
          choices={themes}
          onChoose={onThemeChoose}
          testID="settings-theme"
        />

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
    pressed: {
      opacity: 0.82,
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
  });
