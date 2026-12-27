import Slider from '@react-native-community/slider';
import { StyleSheet, Text, View } from 'react-native';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';

export type SliderRowProps = {
  readonly label: string;
  readonly valueText: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly onChange: (value: number) => void;
  /** The row's test ID; its value and slider add `-value` and `-slider`. */
  readonly testID: string;
};

/** One setting tuned by sliding, on a panel like `StepperRow`'s. */
export function SliderRow({
  label,
  valueText,
  value,
  min,
  max,
  step,
  onChange,
  testID,
}: SliderRowProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.panel} testID={testID}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value} testID={`${testID}-value`}>
          {valueText}
        </Text>
      </View>
      <Slider
        testID={`${testID}-slider`}
        accessibilityLabel={label}
        style={styles.slider}
        value={value}
        minimumValue={min}
        maximumValue={max}
        step={step}
        onValueChange={onChange}
        minimumTrackTintColor={theme.colors.accent}
        maximumTrackTintColor={theme.colors.panelStrong}
        thumbTintColor={theme.colors.accent}
      />
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    panel: {
      gap: spacing.xs,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.panel,
      borderWidth: 1,
      borderColor: theme.colors.panelBorder,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    label: {
      flex: 1,
      minWidth: 0,
      color: theme.colors.textOnBackground,
      fontSize: 15,
      ...theme.fonts.bold,
    },
    value: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 13,
      ...theme.fonts.regular,
    },
    slider: {
      width: '100%',
      height: 40,
    },
  });
