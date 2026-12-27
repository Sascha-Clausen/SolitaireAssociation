import { StyleSheet, Text, View } from 'react-native';
import type { SettingChoice } from '../selectors/options-view-model';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { SoundPressable } from './sound-pressable';

export type ChoiceGroupProps<Id extends string> = {
  readonly label: string;
  readonly choices: readonly SettingChoice<Id>[];
  readonly onChoose: (id: Id) => void;
  /** The group's test ID; each button adds `-<id>`. */
  readonly testID: string;
};

/** A setting with a few named values: its label and one button per value, the one in use marked. */
export function ChoiceGroup<Id extends string>({
  label,
  choices,
  onChoose,
  testID,
}: ChoiceGroupProps<Id>) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.choiceGroup} testID={testID}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {choices.map((choice) => (
          <SoundPressable
            key={choice.id}
            testID={`${testID}-${choice.id}`}
            onPress={() => onChoose(choice.id)}
            style={[styles.choice, choice.selected ? styles.choiceSelected : null]}
          >
            <Text style={[styles.choiceName, choice.selected ? styles.choiceNameSelected : null]}>
              {choice.selected ? `✓ ${choice.name}` : choice.name}
            </Text>
          </SoundPressable>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    label: {
      color: theme.colors.textOnBackground,
      fontSize: 16,
      ...theme.fonts.bold,
      ...theme.backgroundTextShadow,
    },
    choiceGroup: {
      gap: spacing.md,
    },
    choices: {
      gap: spacing.sm,
    },
    choice: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.backgroundButton,
      borderWidth: 2,
      borderColor: theme.colors.buttonSecondaryBorder,
    },
    choiceSelected: {
      borderColor: theme.colors.buttonPrimary,
    },
    choiceName: {
      color: theme.colors.textOnBackground,
      fontSize: 15,
      ...theme.fonts.medium,
    },
    choiceNameSelected: {
      ...theme.fonts.bold,
    },
  });
