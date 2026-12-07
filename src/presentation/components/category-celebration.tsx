import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useAnnouncement } from '../hooks/use-announcement';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import { strings } from '../strings';
import { colors, radii, shadows, spacing } from '../theme';

export type CategoryCelebrationViewModel = {
  readonly id: number;
  readonly categoryName: string;
};

export type CategoryCelebrationProps = {
  readonly celebration: CategoryCelebrationViewModel | null;
};

/**
 * A short, non-blocking banner shown when a category completes. The hook clears the state after
 * 1.2 s; this component only runs the visual pulse.
 */
export function CategoryCelebration({ celebration }: CategoryCelebrationProps) {
  const reduceMotion = useReducedMotion();
  useAnnouncement(
    celebration === null
      ? null
      : strings.feedback.categoryCompletedAnnouncement(celebration.categoryName),
  );
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (celebration === null) {
      return;
    }

    if (reduceMotion) {
      progress.setValue(1);
      return;
    }

    progress.setValue(0);
    Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(600),
      Animated.timing(progress, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start();
  }, [celebration, progress, reduceMotion]);

  if (celebration === null) {
    return null;
  }

  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });

  return (
    <Animated.View
      pointerEvents="none"
      testID="category-celebration"
      style={[styles.container, { opacity: progress, transform: [{ scale }] }]}
    >
      <Text style={styles.kicker}>{strings.feedback.categoryCompleteKicker}</Text>
      <Text style={styles.name}>{celebration.categoryName}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: '38%',
    left: spacing.xl,
    right: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.gold,
    backgroundColor: 'rgba(21, 81, 51, 0.94)',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    ...shadows.floating,
  },
  kicker: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  name: {
    color: colors.textOnDark,
    fontSize: 24,
    fontWeight: '800',
  },
});
