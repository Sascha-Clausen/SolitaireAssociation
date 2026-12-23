import { Pressable, StyleSheet, Text, View } from 'react-native';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { SoundPressable } from './sound-pressable';

export type StepperRowProps = {
  readonly label: string;
  readonly valueText: string;
  /** One line below the steppers that explains the setting. */
  readonly help?: string;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
  readonly disabled: boolean;
  /** True greys out the whole row and stops its buttons: the setting has no effect now. */
  readonly inactive?: boolean;
  readonly onStep: (direction: 1 | -1) => void;
  /** False when a step plays a sound of its own, so its buttons play no tap. */
  readonly tapSound?: boolean;
  /** The row's test ID; its value and buttons add `-value`, `-decrement` and `-increment`. */
  readonly testID: string;
};

/**
 * One setting: its label and value, and a − and + stepper. Shared by the Custom and Options
 * screens.
 */
export function StepperRow({
  label,
  valueText,
  help,
  canDecrement,
  canIncrement,
  disabled,
  inactive = false,
  onStep,
  tapSound = true,
  testID,
}: StepperRowProps) {
  const styles = useThemedStyles(makeStyles);
  const StepButton = tapSound ? SoundPressable : Pressable;
  const decrementDisabled = disabled || inactive || !canDecrement;
  const incrementDisabled = disabled || inactive || !canIncrement;

  return (
    <View style={[styles.panel, inactive ? styles.disabled : null]} testID={testID}>
      <View style={styles.row}>
        <View style={styles.rowText}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.value} testID={`${testID}-value`}>
            {valueText}
          </Text>
        </View>
        <View style={styles.stepper}>
          <StepButton
            disabled={decrementDisabled}
            onPress={() => onStep(-1)}
            testID={`${testID}-decrement`}
            style={({ pressed }) => [
              styles.stepButton,
              pressed ? styles.pressed : null,
              decrementDisabled && !inactive ? styles.disabled : null,
            ]}
          >
            <Text style={styles.stepText}>−</Text>
          </StepButton>
          <StepButton
            disabled={incrementDisabled}
            onPress={() => onStep(1)}
            testID={`${testID}-increment`}
            style={({ pressed }) => [
              styles.stepButton,
              pressed ? styles.pressed : null,
              incrementDisabled && !inactive ? styles.disabled : null,
            ]}
          >
            <Text style={styles.stepText}>+</Text>
          </StepButton>
        </View>
      </View>
      {help === undefined ? null : (
        <Text style={styles.help} testID={`${testID}-help`}>
          {help}
        </Text>
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    panel: {
      justifyContent: 'center',
      gap: spacing.sm,
      minHeight: 64,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.panel,
      borderWidth: 1,
      borderColor: theme.colors.panelBorder,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    rowText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    label: {
      color: theme.colors.textOnBackground,
      fontSize: 16,
      ...theme.fonts.bold,
    },
    value: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 13,
      ...theme.fonts.regular,
    },
    help: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 13,
      lineHeight: 18,
      ...theme.fonts.regular,
    },
    stepper: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    stepButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.panelStrong,
    },
    stepText: {
      color: theme.colors.textOnBackground,
      fontSize: 22,
      ...theme.fonts.bold,
    },
    pressed: {
      opacity: 0.82,
    },
    disabled: {
      opacity: 0.5,
    },
  });
