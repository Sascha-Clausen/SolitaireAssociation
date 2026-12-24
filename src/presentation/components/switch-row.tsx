import { StyleSheet, Text, View } from 'react-native';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { SoundPressable } from './sound-pressable';

export type SwitchRowProps = {
  readonly label: string;
  readonly valueText: string;
  readonly on: boolean;
  readonly testID: string;
  readonly onPress: () => void;
};

/** An On/Off setting on a panel like `StepperRow`'s: its label and a pill that flips it. */
export function SwitchRow({ label, valueText, on, testID, onPress }: SwitchRowProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <SoundPressable
        testID={testID}
        onPress={onPress}
        style={[styles.switch, on ? styles.switchOn : null]}
      >
        <Text style={[styles.switchText, on ? styles.switchTextOn : null]}>{valueText}</Text>
      </SoundPressable>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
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
    label: {
      flex: 1,
      minWidth: 0,
      color: theme.colors.textOnBackground,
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
  });
