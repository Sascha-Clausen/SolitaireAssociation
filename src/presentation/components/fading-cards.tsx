import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { FADE_MS } from '../layout/deal-timing';
import { useTableMotionPhase } from './table-motion-context';

export type FadingCardsProps = {
  /**
   * The tableau stays hidden while the cards are dealt; the other piles show again. After a
   * shuffle the draw pile too stays hidden, under the dealing deck.
   */
  readonly region: 'tableau' | 'draw' | 'other';
  /** Drawn behind the cards while the table is not at rest. */
  readonly placeholder: ReactNode;
  /** The corner the placeholder sits in; the waste pile is fanned from the right. */
  readonly placeholderSide?: 'left' | 'right';
  readonly children: ReactNode;
};

/**
 * Fades and hides cards on the table while a level is dealt. It always renders the same tree, so
 * a phase change never remounts a card.
 */
export function FadingCards({
  region,
  placeholder,
  placeholderSide = 'left',
  children,
}: FadingCardsProps) {
  const { phase, fromCentre } = useTableMotionPhase();
  const opacity = useSharedValue(1);
  // Static, so the real cards appear in the same frame in which the overlay goes.
  const hidden =
    phase === 'covered' ||
    phase === 'shuffling' ||
    (phase === 'dealing' && (region === 'tableau' || (region === 'draw' && fromCentre)));

  useEffect(() => {
    opacity.set(
      phase === 'fading'
        ? withTiming(0, { duration: FADE_MS, reduceMotion: ReduceMotion.Never })
        : 1,
    );
  }, [phase, opacity]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <View>
      {phase === 'rest' ? null : (
        <View
          testID={`card-placeholder-${region}`}
          pointerEvents="none"
          style={[styles.placeholder, placeholderSide === 'left' ? styles.left : styles.right]}
        >
          {placeholder}
        </View>
      )}
      <View
        testID={`fading-cards-${region}`}
        collapsable={false}
        style={{ opacity: hidden ? 0 : 1 }}
      >
        <Animated.View style={fadeStyle}>{children}</Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    position: 'absolute',
    top: 0,
  },
  left: {
    left: 0,
  },
  right: {
    right: 0,
  },
});
