import { Animated } from 'react-native';
import { Easing } from 'react-native-reanimated';
import type { StackCardStyleInterpolator, StackNavigationOptions } from 'expo-router/js-stack';

/**
 * How screens change (`docs/game-rules.md` §12.8, ADR-0028, ADR-0033). The pure parts live here so
 * the root layout stays a thin wrapper and tests need no navigator.
 */

/** How far the background scrolls per depth step, as a share of the screen width. */
export const PAN_FRACTION = 1 / 3;

/** The slide time of a screen change; the background pan takes the same time. */
export const PAN_DURATION_MS = 400;

/**
 * The easing of the slide and of the background pan, so the two stay in step. It is Reanimated's
 * easing, a worklet: the background pan runs it on the UI thread, where a plain function crashes
 * the app on the first screen change. The JavaScript stack calls it as an ordinary function.
 */
export const SLIDE_EASING = Easing.inOut(Easing.sin);

type TransitionSpec = NonNullable<StackNavigationOptions['transitionSpec']>['open'];

const SLIDE_TIMING: TransitionSpec = {
  animation: 'timing',
  config: { duration: PAN_DURATION_MS, easing: SLIDE_EASING },
};

/** Opening and closing take the same time, so Back is the exact reverse of the slide in. */
export const slideTransitionSpec = { open: SLIDE_TIMING, close: SLIDE_TIMING };

/**
 * The slide, for opening and for Back alike: the screen enters from one screen width to the right,
 * the screen below leaves by one full width to the left, and Back drives the same progress
 * backwards. No overlay, no shadow, no fade: the cards stay transparent so the shared background
 * shows through (ADR-0033).
 */
export const slideInterpolator: StackCardStyleInterpolator = ({
  current,
  next,
  inverted,
  layouts: { screen },
}) => {
  const entering = Animated.multiply(
    current.progress.interpolate({
      inputRange: [0, 1],
      outputRange: [screen.width, 0],
      extrapolate: 'clamp',
    }),
    inverted,
  );
  const leaving = next
    ? Animated.multiply(
        next.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -screen.width],
          extrapolate: 'clamp',
        }),
        inverted,
      )
    : 0;

  return { cardStyle: { transform: [{ translateX: entering }, { translateX: leaving }] } };
};

/**
 * Where the background rests for a path: the start screen is depth 0, every other screen depth 1.
 * A replace at depth 1 (Generate, Next level, New level) leaves it where it is.
 */
export function backgroundDepth(pathname: string): 0 | 1 {
  return pathname === '/' || pathname === '' ? 0 : 1;
}

/** The background's horizontal offset in a screen this wide: left by one step per depth. */
export function panOffset(depth: number, screenWidth: number): number {
  return -depth * screenWidth * PAN_FRACTION;
}

/**
 * Set on a game that replaced another game (Next level, New level) until it has appeared. Such a
 * game appears with no slide.
 */
export const REPLACED_PARAM = 'replaced';

/** Set on a game that was just created, so its screen deals the cards (`docs/game-rules.md` §12.9). */
export const DEAL_PARAM = 'deal';

export type GameAnimation = 'default' | 'none';

/** The stack animation of a game screen, from its route parameters: `none` for a replaced game. */
export function gameAnimation(params: object | undefined): GameAnimation {
  const replaced = (params as Record<string, unknown> | undefined)?.[REPLACED_PARAM];
  return replaced ? 'none' : 'default';
}
