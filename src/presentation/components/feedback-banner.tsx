import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import { colors, radii, spacing } from '../theme';

export type FeedbackViewModel = {
  readonly message: string;
};

export type FeedbackBannerProps = {
  readonly feedback: FeedbackViewModel | null;
};

/**
 * A small floating hint over the board for association feedback and other short messages.
 * It ignores touches, so it never blocks a card underneath.
 */
export function FeedbackBanner({ feedback }: FeedbackBannerProps) {
  const reduceMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (feedback === null) {
      return;
    }

    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }

    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [feedback, opacity, reduceMotion]);

  if (feedback === null) {
    return null;
  }

  return (
    <Animated.View
      testID="feedback-banner"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={[styles.container, { opacity }]}
    >
      <View testID="feedback-pill" style={styles.pill}>
        <Text style={styles.text}>{feedback.message}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.lg,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  pill: {
    maxWidth: 360,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  text: {
    color: colors.textOnDark,
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
});
