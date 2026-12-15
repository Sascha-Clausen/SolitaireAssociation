import { StyleSheet, Text, View } from 'react-native';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import type { ControlIcon } from '../icons/control-icons';
import { SymbolIcon } from '../icons/symbol-icon';
import { SoundPressable } from './sound-pressable';

/** One button in the bar under the board. The screen builds these; the bar holds no rules. */
export type GameActionBarItem = {
  readonly id: string;
  readonly label: string;
  readonly icon?: ControlIcon;
  readonly disabled?: boolean;
  readonly onPress: () => void;
  readonly testID: string;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
};

export type GameActionBarProps = {
  readonly items: readonly GameActionBarItem[];
  /** Blocks taps on every item without changing its look, for example while a card is dragged. */
  readonly blocked?: boolean;
};

/**
 * A centred row of pill buttons under the board. It wraps when more buttons are added, and the
 * board above shrinks to make room. An empty list renders nothing.
 */
export function GameActionBar({ items, blocked = false }: GameActionBarProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (items.length === 0) {
    return null;
  }

  return (
    <View testID="game-action-bar" style={styles.bar}>
      {items.map((item) => {
        const itemDisabled = !!item.disabled;
        const inert = blocked || itemDisabled;
        return (
          <SoundPressable
            key={item.id}
            testID={item.testID}
            accessibilityRole="button"
            accessibilityLabel={item.accessibilityLabel ?? item.label}
            accessibilityHint={item.accessibilityHint}
            accessibilityState={{ disabled: inert }}
            disabled={inert}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.pill,
              pressed ? styles.pressed : null,
              itemDisabled ? styles.disabled : null,
            ]}
          >
            {item.icon ? (
              <SymbolIcon
                testID={`${item.testID}-icon`}
                android={item.icon.android}
                ios={item.icon.ios}
                size={20}
                color={theme.colors.actionPillText}
                fallback={<Text style={styles.icon}>{item.icon.text}</Text>}
              />
            ) : null}
            <Text style={styles.label}>{item.label}</Text>
          </SoundPressable>
        );
      })}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: theme.colors.actionBar,
      borderTopWidth: 1,
      borderTopColor: theme.colors.actionBarBorder,
    },
    pill: {
      minHeight: 44,
      minWidth: 96,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.xl,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.actionPill,
      borderWidth: 2,
      borderColor: theme.colors.actionPillBorder,
      ...theme.shadows.button,
    },
    pressed: {
      backgroundColor: theme.colors.actionPillPressed,
    },
    disabled: {
      opacity: 0.4,
    },
    icon: {
      color: theme.colors.actionPillText,
      fontSize: 18,
    },
    label: {
      color: theme.colors.actionPillText,
      fontSize: 16,
      ...theme.fonts.bold,
    },
  });
