import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Language } from '@/domain/generation/word-bank';
import { ChoiceGroup } from '../components/choice-group';
import { Greeting } from '../components/greeting';
import { RoundIconButton } from '../components/round-icon-button';
import { SoundPressable } from '../components/sound-pressable';
import { WordBankNotice } from '../components/word-bank-notice';
import { CONTROL_ICONS } from '../icons/control-icons';
import type { SettingChoice, SoundChoiceId } from '../selectors/options-view-model';
import { useStrings } from '../i18n/strings-context';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';

export type SettingsScreenProps = {
  readonly onBack: () => void;
  readonly sounds: readonly SettingChoice<SoundChoiceId>[];
  readonly onSoundChoose: (choice: SoundChoiceId) => void;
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
  sounds,
  onSoundChoose,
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

        <ChoiceGroup
          label={strings.settings.sound.label}
          choices={sounds}
          onChoose={onSoundChoose}
          testID="settings-sound"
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
  });
