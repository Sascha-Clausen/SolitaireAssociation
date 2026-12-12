import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useAnnouncement } from '../hooks/use-announcement';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import { strings } from '../strings';
import { colors, fonts, shadows, spacing } from '../theme';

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
      <View testID="category-celebration-check" style={styles.checkCircle}>
        <View style={styles.checkMark} />
      </View>
      <Text style={styles.kicker}>{strings.feedback.categoryCompleteKicker}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.name}>
        {celebration.categoryName}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: '34%',
    left: spacing.xxl * 2,
    right: spacing.xxl * 2,
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: colors.honey,
    backgroundColor: colors.paper,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    ...shadows.floating,
  },
  checkCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.felt,
  },
  checkMark: {
    width: 12,
    height: 22,
    marginTop: -4,
    borderRightWidth: 3.5,
    borderBottomWidth: 3.5,
    borderColor: colors.paper,
    transform: [{ rotate: '45deg' }],
  },
  kicker: {
    color: colors.cocoaMuted,
    fontSize: 11,
    fontFamily: fonts.label,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  name: {
    color: colors.cocoa,
    fontSize: 24,
    fontFamily: fonts.display,
  },
});
