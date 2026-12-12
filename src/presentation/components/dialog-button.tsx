import { StyleSheet, Text } from 'react-native';
import { colors, fonts, radii, raisedEdge, spacing } from '../theme';
import { SoundPressable } from './sound-pressable';

export type DialogButtonTone = 'primary' | 'secondary' | 'danger';

export type DialogButtonProps = {
  readonly label: string;
  readonly onPress?: () => void;
  readonly tone?: DialogButtonTone;
  readonly testID?: string;
};

export function DialogButton({ label, onPress, tone = 'secondary', testID }: DialogButtonProps) {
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

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  primary: {
    backgroundColor: colors.paper,
    ...raisedEdge(colors.buttonEdge),
  },
  secondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  danger: {
    backgroundColor: colors.coral,
    ...raisedEdge(colors.coralDeep),
  },
  text: {
    fontSize: 17,
    fontFamily: fonts.display,
  },
  primaryText: {
    color: colors.feltDark,
  },
  secondaryText: {
    color: colors.textOnDark,
  },
  dangerText: {
    color: colors.coralInk,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
});
