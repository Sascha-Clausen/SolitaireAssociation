import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import type { ControlIcon } from '../icons/control-icons';
import { SymbolIcon } from '../icons/symbol-icon';
import { SoundPressable } from './sound-pressable';

const BAR_MS = 200;
// They always play (ADR-0025).
const SLIDE = LinearTransition.duration(BAR_MS).reduceMotion(ReduceMotion.Never);
const APPEAR = FadeIn.duration(BAR_MS).reduceMotion(ReduceMotion.Never);
const VANISH = FadeOut.duration(BAR_MS).reduceMotion(ReduceMotion.Never);

/** Windows narrower than this get pills with less side padding, so two share a row. */
const NARROW_WINDOW_WIDTH = 400;

/** One button in the bar under the board. The screen builds these; the bar holds no rules. */
export type GameActionBarItem = {
  readonly id: string;
  readonly label: string;
  readonly icon?: ControlIcon;
  readonly disabled?: boolean;
  /** Drawn pressed while true. */
  readonly active?: boolean;
  readonly onPress: () => void;
  readonly testID: string;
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
  const narrow = useWindowDimensions().width < NARROW_WINDOW_WIDTH;
  if (items.length === 0) {
    return null;
  }

  return (
    // Nothing fades in when the screen first shows the bar.
    <LayoutAnimationConfig skipEntering>
      <View testID="game-action-bar" style={styles.bar}>
        {items.map((item) => {
          const itemDisabled = !!item.disabled;
          const inert = blocked || itemDisabled;
          return (
            <Animated.View key={item.id} layout={SLIDE} entering={APPEAR} exiting={VANISH}>
              <SoundPressable
                testID={item.testID}
                disabled={inert}
                onPress={item.onPress}
                accessibilityState={{ disabled: inert, selected: !!item.active }}
                style={({ pressed }) => [
                  styles.pill,
                  narrow ? styles.narrowPill : null,
                  pressed || item.active ? styles.pressed : null,
                ]}
              >
                {/* Only the content fades when disabled, so the art never shows through the pill. */}
                <View
                  testID={`${item.testID}-content`}
                  style={[styles.content, itemDisabled ? styles.disabled : null]}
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
                </View>
              </SoundPressable>
            </Animated.View>
          );
        })}
      </View>
    </LayoutAnimationConfig>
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
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.actionPill,
      borderWidth: 2,
      borderColor: theme.colors.actionPillBorder,
      ...theme.shadows.button,
    },
    narrowPill: {
      paddingHorizontal: spacing.md,
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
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
