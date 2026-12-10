import { StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import { colors, radii, spacing } from '../theme';
import { strings } from '../strings';
import { SoundPressable } from './sound-pressable';

export type StepperRowProps = {
  readonly label: string;
  readonly valueText: string;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
  readonly disabled: boolean;
  readonly onStep: (direction: 1 | -1) => void;
  /** The row's test ID; its value and buttons add `-value`, `-decrement` and `-increment`. */
  readonly testID: string;
};

/**
 * One setting: its label and value, and a − and + stepper. The row is one adjustable control for
 * VoiceOver, so swiping up or down steps it; the buttons serve touch. Shared by the Custom and
 * Options screens.
 */
export function StepperRow({
  label,
  valueText,
  canDecrement,
  canIncrement,
  disabled,
  onStep,
  testID,
}: StepperRowProps) {
  const adjust = (event: AccessibilityActionEvent) => {
    const { actionName } = event.nativeEvent;
    if (actionName === 'increment') {
      onStep(1);
    } else if (actionName === 'decrement') {
      onStep(-1);
    }
  };
  const decrementDisabled = disabled || !canDecrement;
  const incrementDisabled = disabled || !canIncrement;

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: valueText }}
      accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={adjust}
      style={styles.row}
      testID={testID}
    >
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value} testID={`${testID}-value`}>
          {valueText}
        </Text>
      </View>
      <View style={styles.stepper}>
        <SoundPressable
          accessibilityRole="button"
          accessibilityLabel={strings.custom.decrease(label)}
          disabled={decrementDisabled}
          onPress={() => onStep(-1)}
          testID={`${testID}-decrement`}
          style={({ pressed }) => [
            styles.stepButton,
            pressed ? styles.pressed : null,
            decrementDisabled ? styles.disabled : null,
          ]}
        >
          <Text style={styles.stepText}>−</Text>
        </SoundPressable>
        <SoundPressable
          accessibilityRole="button"
          accessibilityLabel={strings.custom.increase(label)}
          disabled={incrementDisabled}
          onPress={() => onStep(1)}
          testID={`${testID}-increment`}
          style={({ pressed }) => [
            styles.stepButton,
            pressed ? styles.pressed : null,
            incrementDisabled ? styles.disabled : null,
          ]}
        >
          <Text style={styles.stepText}>+</Text>
        </SoundPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 64,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  label: {
    color: colors.textOnDark,
    fontSize: 16,
    fontWeight: '700',
  },
  value: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 13,
    fontWeight: '500',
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
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  stepText: {
    color: colors.textOnDark,
    fontSize: 22,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.5,
  },
});
