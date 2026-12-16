import { StyleSheet, Text, View } from 'react-native';
import type { ThemeChoice } from '../hooks/use-settings-sheet';
import { strings } from '../strings';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';
import { SoundPressable } from './sound-pressable';

export type SettingsModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly soundEnabled: boolean;
  readonly onSoundChange: (enabled: boolean) => void;
  readonly themes: readonly ThemeChoice[];
  readonly onThemeChoose: (themeId: string) => void;
};

/** The player's Settings sheet: the Sound switch and the theme picker (`docs/game-rules.md` §12.7). */
export function SettingsModal({
  visible,
  onClose,
  soundEnabled,
  onSoundChange,
  themes,
  onThemeChoose,
}: SettingsModalProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <OverlayFrame visible={visible} onClose={onClose} testID="settings-modal">
      <Text style={styles.title}>{strings.settings.title}</Text>

      <View style={styles.row}>
        <Text style={styles.label}>{strings.settings.sound}</Text>
        <SoundPressable
          testID="settings-sound-switch"
          accessibilityRole="switch"
          accessibilityLabel={strings.settings.sound}
          accessibilityState={{ checked: soundEnabled }}
          onPress={() => onSoundChange(!soundEnabled)}
          style={[styles.switch, soundEnabled ? styles.switchOn : null]}
        >
          <Text style={[styles.switchText, soundEnabled ? styles.switchTextOn : null]}>
            {soundEnabled ? strings.settings.soundOn : strings.settings.soundOff}
          </Text>
        </SoundPressable>
      </View>

      <Text style={styles.label}>{strings.settings.theme}</Text>
      <View accessibilityRole="radiogroup" style={styles.themes}>
        {themes.map((choice) => (
          <SoundPressable
            key={choice.id}
            testID={`settings-theme-${choice.id}`}
            accessibilityRole="radio"
            accessibilityLabel={choice.name}
            accessibilityHint={strings.settings.themeHint}
            accessibilityState={{ selected: choice.selected, checked: choice.selected }}
            onPress={() => onThemeChoose(choice.id)}
            style={[styles.themeChoice, choice.selected ? styles.themeChoiceSelected : null]}
          >
            <Text style={[styles.themeName, choice.selected ? styles.themeNameSelected : null]}>
              {choice.selected ? `✓ ${choice.name}` : choice.name}
            </Text>
          </SoundPressable>
        ))}
      </View>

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
