import { StyleSheet, Text } from 'react-native';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { SoundPressable } from './sound-pressable';

export type ResetButtonProps = {
  readonly label: string;
  readonly disabled?: boolean;
  readonly onPress: () => void;
  readonly testID: string;
};

/** The outlined Reset to defaults button. Shared by the Custom and Advanced settings screens. */
export function ResetButton({ label, disabled = false, onPress, testID }: ResetButtonProps) {
  const styles = useThemedStyles(makeStyles);

  return (
    <SoundPressable
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <Text style={styles.text}>{label}</Text>
    </SoundPressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      borderColor: theme.colors.accent,
      paddingHorizontal: spacing.lg,
      backgroundColor: theme.colors.backgroundButton,
    },
    text: {
      color: theme.colors.accent,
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
