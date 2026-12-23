import { Animated } from 'react-native';
import { isWorkletFunction } from 'react-native-worklets';
import {
  backgroundDepth,
  gameAnimation,
  PAN_DURATION_MS,
  PAN_FRACTION,
  panOffset,
  REPLACED_PARAM,
  SLIDE_EASING,
  slideInterpolator,
  slideTransitionSpec,
} from '@/presentation/navigation/screen-transition';

describe('backgroundDepth', () => {
  it('puts the start screen at depth 0', () => {
    expect(backgroundDepth('/')).toBe(0);
    expect(backgroundDepth('')).toBe(0);
  });

  it.each(['/custom', '/options', '/settings', '/game/gen-easy-12'])(
    'puts %s at depth 1',
    (pathname) => {
      expect(backgroundDepth(pathname)).toBe(1);
    },
  );

  it('keeps Start game and New level at depth 1, so the background stays still', () => {
    expect(backgroundDepth('/custom')).toBe(backgroundDepth('/game/gen-hard-7'));
    expect(backgroundDepth('/game/gen-easy-1')).toBe(backgroundDepth('/game/gen-easy-2'));
  });
});

describe('panOffset', () => {
  it('is 0 at the start screen and a third of a screen to the left at depth 1', () => {
    expect(panOffset(0, 390)).toBeCloseTo(0);
    expect(panOffset(1, 390)).toBeCloseTo(-130);
    expect(PAN_FRACTION).toBeCloseTo(1 / 3);
  });
});

const SCREEN_WIDTH = 390;

type Progress = Parameters<typeof slideInterpolator>[0]['current']['progress'];

const progressAt = (value: number) =>
  new Animated.Value(value).interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) as Progress;

const read = (node: unknown): number =>
  typeof node === 'number' ? node : (node as { __getValue(): number }).__getValue();

/** What a card sits at, in pixels, for a progress of its own and of the screen above it. */
function interpolate(current: number, next?: number) {
  const style = slideInterpolator({
    current: { progress: progressAt(current) },
    next: next === undefined ? undefined : { progress: progressAt(next) },
    inverted: new Animated.Value(1) as never,
    layouts: { screen: { width: SCREEN_WIDTH, height: 800 } },
  } as never);
  const transform = (style.cardStyle as { transform: { translateX: unknown }[] }).transform;
  return { style, x: transform.reduce((sum, step) => sum + read(step.translateX), 0) };
}

describe('slideInterpolator', () => {
  it('brings an entering screen in from one screen width to the right', () => {
    expect(interpolate(0).x).toBeCloseTo(SCREEN_WIDTH);
    expect(interpolate(0.5).x).toBeCloseTo(SCREEN_WIDTH / 2);
    expect(interpolate(1).x).toBeCloseTo(0);
  });

  it('moves the screen underneath one full screen width to the left, not the iOS 30%', () => {
    expect(interpolate(1, 0).x).toBeCloseTo(0);
    expect(interpolate(1, 0.5).x).toBeCloseTo(-SCREEN_WIDTH / 2);
    expect(interpolate(1, 1).x).toBeCloseTo(-SCREEN_WIDTH);
  });

  it('serves Back too: one table, driven backwards, is the exact reverse of opening', () => {
    const table = [0, 0.25, 0.5, 0.75, 1];
    const opening = table.map((progress) => interpolate(progress).x);
    const closing = [...table].reverse().map((progress) => interpolate(progress).x);
    expect(closing).toEqual([...opening].reverse());

    const covered = table.map((progress) => interpolate(1, progress).x);
    expect([...table].reverse().map((progress) => interpolate(1, progress).x)).toEqual(
      [...covered].reverse(),
    );
  });

  it('draws no overlay, no shadow and no fade, so the shared background shows through', () => {
    for (const style of [interpolate(0.5).style, interpolate(1, 0.5).style]) {
      expect(style).not.toHaveProperty('overlayStyle');
      expect(style).not.toHaveProperty('shadowStyle');
      expect(style).not.toHaveProperty('containerStyle');
      expect(style.cardStyle).not.toHaveProperty('opacity');
    }
  });

  it('takes the same time to open and to close, the time of the background pan', () => {
    for (const spec of [slideTransitionSpec.open, slideTransitionSpec.close]) {
      expect(spec.animation).toBe('timing');
      expect(spec.config).toMatchObject({ duration: PAN_DURATION_MS });
    }
    expect(PAN_DURATION_MS).toBe(400);
  });
});

describe('gameAnimation', () => {
  it('slides a game in from the right and back out again', () => {
    expect(gameAnimation(undefined)).toBe('default');
    expect(gameAnimation({ levelId: 'gen-easy-1' })).toBe('default');
  });

  it('gives a game that replaced another game no slide', () => {
    expect(gameAnimation({ levelId: 'gen-easy-2', [REPLACED_PARAM]: '1' })).toBe('none');
  });
});

describe('SLIDE_EASING', () => {
  // The background pan hands it to Reanimated, which calls it on the UI thread. A plain
  // function there crashes the app on the first screen change (the Settings white screen).
  it('is a worklet, so the background pan can run it on the UI thread', () => {
    expect(isWorkletFunction(SLIDE_EASING)).toBe(true);
  });

  it('runs from 0 to 1, so the JavaScript stack can use it too', () => {
    expect(SLIDE_EASING(0)).toBeCloseTo(0);
    expect(SLIDE_EASING(1)).toBeCloseTo(1);
  });
});
