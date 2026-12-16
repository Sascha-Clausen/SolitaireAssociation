import { StyleSheet, Text } from 'react-native';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { SoundPressable } from './sound-pressable';

export type DialogButtonTone = 'primary' | 'secondary' | 'danger';

export type DialogButtonProps = {
  readonly label: string;
  readonly onPress?: () => void;
  readonly tone?: DialogButtonTone;
  readonly testID?: string;
};

export function DialogButton({ label, onPress, tone = 'secondary', testID }: DialogButtonProps) {
  const styles = useThemedStyles(makeStyles);
  const toneStyle =
    tone === 'primary' ? styles.primary : tone === 'danger' ? styles.danger : styles.secondary;
  const textStyle =
    tone === 'primary'
      ? styles.primaryText
      : tone === 'danger'
        ? styles.dangerText
        : styles.secondaryText;

  return (
    <SoundPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.button,
        toneStyle,
        pressed ? styles.pressed : null,
        !onPress ? styles.disabled : null,
      ]}
    >
      <Text style={[styles.text, textStyle]}>{label}</Text>
    </SoundPressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    primary: {
      backgroundColor: theme.colors.buttonPrimary,
    },
    secondary: {
      backgroundColor: theme.colors.buttonSecondary,
      borderWidth: 1,
      borderColor: theme.colors.buttonSecondaryBorder,
    },
    danger: {
      backgroundColor: theme.colors.danger,
    },
    text: {
      fontSize: 15,
      ...theme.fonts.bold,
    },
    primaryText: {
      color: theme.colors.buttonPrimaryText,
    },
    secondaryText: {
      color: theme.colors.buttonSecondaryText,
    },
    dangerText: {
      color: theme.colors.dangerText,
    },
    pressed: {
      opacity: 0.8,
    },
    disabled: {
      opacity: 0.5,
    },
  });
