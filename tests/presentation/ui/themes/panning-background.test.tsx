import { act, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import { PanningBackground } from '@/presentation/themes/panning-background';
import { ThemeProvider } from '@/presentation/themes';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';

const SCREEN_WIDTH = 390;

beforeEach(() => {
  jest.useFakeTimers();
  Dimensions.set({
    window: { width: SCREEN_WIDTH, height: 844, scale: 1, fontScale: 1 },
    screen: { width: SCREEN_WIDTH, height: 844, scale: 1, fontScale: 1 },
  });
});

afterEach(() => {
  jest.useRealTimers();
});

function offsetOf(): number {
  const style = (getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>)(
    screen.getByTestId('panning-background'),
  );
  const transform = style.transform as readonly { translateX?: number }[] | undefined;
  return transform?.[0]?.translateX ?? 0;
}

function tree(depth: number) {
  return (
    <ThemeProvider theme={sunnyMeadowTheme}>
      <PanningBackground depth={depth} />
    </ThemeProvider>
  );
}

async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(600);
  });
}

describe('PanningBackground', () => {
  it('draws the theme background once, ignoring touches', async () => {
    await render(tree(0));
    expect(screen.getAllByTestId('theme-background-sunny-meadow')).toHaveLength(1);
    expect(screen.getByTestId('panning-background')).toHaveProp('pointerEvents', 'none');
  });

  it('is a third of a screen wider than the screen, for one parallax step', async () => {
    await render(tree(0));
    const style = StyleSheet.flatten(screen.getByTestId('panning-background').props.style);
    expect(style.width).toBeCloseTo((SCREEN_WIDTH * 4) / 3);
  });

  it('rests at its home position at depth 0', async () => {
    await render(tree(0));
    await settle();
    expect(offsetOf()).toBeCloseTo(0);
  });

  it('starts at depth 1 without a pan, so a deep link opens already in place', async () => {
    await render(tree(1));
    expect(offsetOf()).toBeCloseTo(-SCREEN_WIDTH / 3);
  });

  it('scrolls a third of a screen left when a screen opens, and back when it closes', async () => {
    const view = await render(tree(0));
    await view.rerender(tree(1));
    await settle();
    expect(offsetOf()).toBeCloseTo(-SCREEN_WIDTH / 3);
    await view.rerender(tree(0));
    await settle();
    expect(offsetOf()).toBeCloseTo(0);
  });

  it('moves smoothly rather than jumping', async () => {
    const view = await render(tree(0));
    await view.rerender(tree(1));
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect(offsetOf()).toBeLessThan(0);
    expect(offsetOf()).toBeGreaterThan(-SCREEN_WIDTH / 3);
  });

  it('stays where it is when the depth does not change', async () => {
    const view = await render(tree(1));
    await settle();
    await view.rerender(tree(1));
    await settle();
    expect(offsetOf()).toBeCloseTo(-SCREEN_WIDTH / 3);
  });
});
