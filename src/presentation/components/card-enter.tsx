import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';
import { useReducedMotion } from '../hooks/use-reduced-motion';

export type CardEnterProps = {
  readonly children: ReactNode;
  readonly animate?: boolean;
  readonly testID?: string;
};

/**
 * A one-shot enter animation for a card. It fades in, lifts 8 pt, and settles from 96% scale.
 * When Reduce Motion is on, or `animate` is false, the final state is applied immediately.
 */
export function CardEnter({ children, animate = true, testID }: CardEnterProps) {
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(animate ? 0 : 1));
  const hasAnimated = useRef(false);
  // Decided once at mount: a card that appeared without the entrance (it landed from a drag, or
  // was already on screen) never plays it later when `animate` flips.
  const [animateOnMount] = useState(animate);
  const shouldAnimate = animateOnMount && !reduceMotion;

  useEffect(() => {
    // Runs once per mount: a later Reduce Motion or `animate` change never replays the entrance.
    if (!shouldAnimate || hasAnimated.current) {
      progress.setValue(1);
      return;
    }

    hasAnimated.current = true;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [progress, shouldAnimate]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] });

  return (
    <Animated.View
      testID={testID}
      style={{ opacity: progress, transform: [{ translateY }, { scale }] }}
    >
      {children}
    </Animated.View>
  );
}
