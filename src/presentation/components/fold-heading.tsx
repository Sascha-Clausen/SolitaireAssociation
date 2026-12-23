import { StyleSheet, Text } from 'react-native';
import { CONTROL_ICONS } from '../icons/control-icons';
import { SymbolIcon } from '../icons/symbol-icon';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { SoundPressable } from './sound-pressable';

export type FoldHeadingProps = {
  readonly title: string;
  readonly folded: boolean;
  /** A short remark after the title, or `null`. */
  readonly note: string | null;
  readonly onToggle: () => void;
  readonly testID: string;
};

/** A section heading that folds and unfolds the rows below it. */
export function FoldHeading({ title, folded, note, onToggle, testID }: FoldHeadingProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const icon = folded ? CONTROL_ICONS.unfold : CONTROL_ICONS.fold;
  return (
    <SoundPressable
      onPress={onToggle}
      testID={testID}
      style={({ pressed }) => [styles.heading, pressed ? styles.pressed : null]}
    >
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.note}>{note}</Text>
      <SymbolIcon
        android={icon.android}
        ios={icon.ios}
        size={24}
        color={theme.colors.accentOnBackground}
        fallback={<Text style={styles.title}>{icon.text}</Text>}
      />
    </SoundPressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    heading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 44,
    },
    title: {
      color: theme.colors.accentOnBackground,
      fontSize: 13,
      ...theme.fonts.heavy,
      letterSpacing: 0.8,
      textTransform: 'uppercase',
      ...theme.backgroundTextShadow,
    },
    note: {
      flex: 1,
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 13,
      ...theme.fonts.regular,
      ...theme.backgroundTextShadow,
    },
    pressed: {
      opacity: 0.82,
    },
  });
