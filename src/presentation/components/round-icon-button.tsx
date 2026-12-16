import { StyleSheet, Text } from 'react-native';
import { SymbolIcon } from '../icons/symbol-icon';
import type { AndroidSymbolName } from '../icons/symbol-names';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { SoundPressable } from './sound-pressable';

export type RoundIconButtonProps = {
  readonly icon: {
    readonly android: AndroidSymbolName;
    readonly ios: string;
    readonly text: string;
  };
  readonly accessibilityLabel: string;
  readonly onPress?: () => void;
  readonly testID: string;
  readonly size?: number;
};

/** A round button with one icon (back, menu, settings), styled by the theme. */
export function RoundIconButton({
  icon,
  accessibilityLabel,
  onPress,
  testID,
  size = 44,
}: RoundIconButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <SoundPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={!onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { width: size, height: size, borderRadius: size / 2 },
        pressed ? styles.pressed : null,
      ]}
    >
      <SymbolIcon
        android={icon.android}
        ios={icon.ios}
        size={Math.round(size * 0.56)}
        color={theme.colors.iconButtonText}
        fallback={<Text style={styles.fallback}>{icon.text}</Text>}
      />
    </SoundPressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.iconButton,
      borderWidth: 2,
      borderColor: theme.colors.iconButtonBorder,
      ...theme.shadows.button,
    },
    pressed: {
      opacity: 0.8,
    },
    fallback: {
      color: theme.colors.iconButtonText,
      fontSize: 20,
      lineHeight: 24,
      ...theme.fonts.bold,
    },
  });
