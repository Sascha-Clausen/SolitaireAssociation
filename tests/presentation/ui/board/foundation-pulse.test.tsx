import { act, render, screen, userEvent } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { FOUNDATION_MOTION } from '@/presentation/components/foundation-motion';
import { Pulse } from '@/presentation/components/foundation-motion/pulse';
import { FoundationSlotView } from '@/presentation/components/foundation-slot-view';
import { GameScreen } from '@/presentation/screens/game-screen';
import type { FoundationSlotViewModel } from '@/presentation/selectors/game-view-model';
import { cardId, categoryCardId, createEngineFixture } from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

afterEach(() => {
  jest.restoreAllMocks();
});

function reduceMotion(enabled: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(enabled);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
}

function pulse(pulseKey: number | null, joinAnimation: 'dip' | 'glow' = 'dip') {
  return (
    <Pulse playKey={pulseKey} style={joinAnimation} radius={8}>
      <Text>Flowers</Text>
    </Pulse>
  );
}

/** Renders, lets useReducedMotion settle, and returns a cleared Animated.timing spy. */
async function renderSettled(element: React.ReactElement) {
  const timing = jest.spyOn(Animated, 'timing');
  const view = await render(element);
  await act(async () => {});
  timing.mockClear();
  return { ...view, timing };
}

describe('Pulse (docs/game-rules.md §8.2)', () => {
  it('does not animate on mount, even with a pulse key', async () => {
    reduceMotion(false);
    const timing = jest.spyOn(Animated, 'timing');

    await render(pulse(3));
    await act(async () => {});

    expect(timing).not.toHaveBeenCalled();
    expect(screen.getByText('Flowers')).toBeOnTheScreen();
  });

  it('dips once when the key changes, without a glow ring', async () => {
    reduceMotion(false);
    const { rerender, timing } = await renderSettled(pulse(null));

    await rerender(pulse(1));

    expect(timing).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('foundation-pulse')).toBeOnTheScreen();
    expect(screen.queryByTestId('foundation-pulse-glow')).toBeNull();
  });

  it('flashes a gold ring once when the key changes in glow style', async () => {
    reduceMotion(false);
    const { rerender, timing } = await renderSettled(pulse(null, 'glow'));

    await rerender(pulse(1, 'glow'));

    expect(timing).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('foundation-pulse-glow')).toBeOnTheScreen();
  });

  it('does not replay for the same key or when the key clears', async () => {
    reduceMotion(false);
    const { rerender, timing } = await renderSettled(pulse(1));

    await rerender(pulse(1));
    await rerender(pulse(null));

    expect(timing).not.toHaveBeenCalled();
  });

  it('does not animate under Reduce Motion', async () => {
    reduceMotion(true);
    const { rerender, timing } = await renderSettled(pulse(null));

    await rerender(pulse(1));

    expect(timing).not.toHaveBeenCalled();
  });
});

describe('FOUNDATION_MOTION.complete (docs/game-rules.md §8.3)', () => {
  const Complete = FOUNDATION_MOTION.complete;

  /** Animated.timing whose start finishes at once, so the end callback runs. */
  function finishingTiming() {
    return jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: (callback?: (result: { finished: boolean }) => void) =>
            callback?.({ finished: true }),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );
  }

  function complete(onDone: () => void, style: 'dip' | 'glow' = 'dip') {
    return (
      <Complete playKey={1} style={style} radius={8} playOnMount onDone={onDone}>
        <Text>Flowers</Text>
      </Complete>
    );
  }

  it.each(['dip', 'glow'] as const)(
    'plays once on mount in %s style and calls onDone once when it ends',
    async (style) => {
      reduceMotion(false);
      const timing = finishingTiming();
      const onDone = jest.fn();

      const { rerender } = await render(complete(onDone, style));
      await act(async () => {});
      await rerender(complete(onDone, style));
      await act(async () => {});

      expect(timing).toHaveBeenCalledTimes(1);
      expect(onDone).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Flowers')).toBeOnTheScreen();
    },
  );
});

describe('FoundationSlotView pulse', () => {
  const slot: FoundationSlotViewModel = {
    slotIndex: 0,
    isEmpty: false,
    categoryCardId: cardId(categoryCardId('flowers')),
    categoryId: null,
    categoryName: 'Flowers',
    assignedCount: 1,
    requiredCount: 2,
    progressLabel: '1 / 2',
    validDestination: false,
    pulseKey: null,
  };

  it('animates the card and pops the word-count pill when its pulse key changes', async () => {
    reduceMotion(false);
    const { rerender, timing } = await renderSettled(
      <FoundationSlotView slot={slot} cardWidth={60} cardHeight={84} />,
    );

    await rerender(
      <FoundationSlotView slot={{ ...slot, pulseKey: 1 }} cardWidth={60} cardHeight={84} />,
    );

    expect(timing).toHaveBeenCalledTimes(2);
  });
});

describe('GameScreen Word joins category option', () => {
  it('uses the style the option sets', async () => {
    reduceMotion(false);
    const { level } = createEngineFixture();
    const services = makeServices([level]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, joinAnimation: 'glow' });
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText(level.name);
    await user.press(screen.getByTestId(`tableau-card-${cardId(categoryCardId('flowers'))}`));
    await user.press(screen.getByTestId('foundation-slot-0'));

    expect(await screen.findByTestId('foundation-pulse-glow')).toBeOnTheScreen();

    await act(async () => {
      await services.options.set({ ...DEFAULT_APP_OPTIONS, joinAnimation: 'dip' });
    });

    expect(screen.queryByTestId('foundation-pulse-glow')).toBeNull();
  });
});
