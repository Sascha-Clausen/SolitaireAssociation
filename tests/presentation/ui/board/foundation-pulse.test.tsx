import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { COMPLETE_ANIMATIONS, JOIN_ANIMATIONS } from '@/presentation/components/foundation-motion';
import { FoundationSlotView } from '@/presentation/components/foundation-slot-view';
import { GameScreen } from '@/presentation/screens/game-screen';
import type { FoundationSlotViewModel } from '@/presentation/selectors/game-view-model';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createLevelFromSpec,
  wordCardId,
} from '@tests/support/fixtures/engine';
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
  const Join = JOIN_ANIMATIONS[joinAnimation];
  return (
    <Join playKey={pulseKey} radius={8}>
      <Text>Flowers</Text>
    </Join>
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

describe('COMPLETE_ANIMATIONS (docs/game-rules.md §8.3)', () => {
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
    const Complete = COMPLETE_ANIMATIONS[style];
    return (
      <Complete playKey={1} radius={8} playOnMount onDone={onDone}>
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

describe('FoundationSlotView completing category (docs/game-rules.md §8.3)', () => {
  const empty: FoundationSlotViewModel = {
    slotIndex: 0,
    isEmpty: true,
    categoryCardId: null,
    categoryId: null,
    categoryName: null,
    assignedCount: 0,
    requiredCount: 0,
    progressLabel: 'Empty',
    validDestination: false,
    pulseKey: null,
    completing: { key: 4, categoryName: 'Flowers', requiredCount: 2 },
  };

  it('shows the card at full count, plays on mount, reports done and stays an empty slot', async () => {
    reduceMotion(false);
    const timing = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: (callback?: (result: { finished: boolean }) => void) =>
            callback?.({ finished: true }),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );
    const onCompletionDone = jest.fn();
    const onPress = jest.fn();
    const user = userEvent.setup();

    await render(
      <FoundationSlotView
        slot={empty}
        cardWidth={60}
        cardHeight={84}
        onPress={onPress}
        onCompletionDone={onCompletionDone}
      />,
    );
    await act(async () => {});

    const slotView = screen.getByTestId('foundation-slot-0');
    expect(within(slotView).getByText('Flowers')).toBeOnTheScreen();
    expect(within(slotView).getByText('2 / 2')).toBeOnTheScreen();
    expect(slotView.props.accessibilityLabel).toBe('Empty foundation slot 1');
    expect(timing).toHaveBeenCalled();
    expect(onCompletionDone).toHaveBeenCalledWith(4);

    await user.press(slotView);
    expect(onPress).toHaveBeenCalledWith(0);
  });
});

describe('GameScreen completing category', () => {
  function holdTiming() {
    jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );
  }

  async function completeFlowers(options: Partial<typeof DEFAULT_APP_OPTIONS> = {}) {
    const { level } = createEngineFixture();
    const services = makeServices([level]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, ...options });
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
    await act(async () => {});

    await user.press(screen.getByTestId(`tableau-card-${cardId(categoryCardId('flowers'))}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    await user.press(screen.getByTestId(`tableau-card-${cardId(wordCardId('flowers', 'Tulip'))}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    await user.press(screen.getByTestId('draw-pile-button'));
    await user.press(
      await screen.findByTestId(`waste-card-${cardId(wordCardId('flowers', 'Rose'))}`),
    );
    await user.press(screen.getByTestId('foundation-slot-0'));

    const slotView = await screen.findByTestId('foundation-slot-0');
    expect(await within(slotView).findByText('2 / 2')).toBeOnTheScreen();
    return slotView;
  }

  it('keeps the completed category in its slot while the animation runs', async () => {
    reduceMotion(false);
    holdTiming();

    const slotView = await completeFlowers();

    expect(within(slotView).getByText('Flowers')).toBeOnTheScreen();
  });

  it('plays the Category completes style, not the Word joins category style', async () => {
    reduceMotion(false);
    holdTiming();

    const slotView = await completeFlowers({ joinAnimation: 'dip', completeAnimation: 'glow' });

    expect(within(slotView).getByTestId('foundation-pulse-glow')).toBeOnTheScreen();
  });

  it('plays a dip on completion when only Word joins category is set to glow', async () => {
    reduceMotion(false);
    holdTiming();

    const slotView = await completeFlowers({ joinAnimation: 'glow', completeAnimation: 'dip' });

    expect(within(slotView).queryByTestId('foundation-pulse-glow')).toBeNull();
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

    const slot = screen.getByTestId('foundation-slot-0');
    expect(await within(slot).findByTestId('foundation-pulse-glow')).toBeOnTheScreen();

    await act(async () => {
      await services.options.set({ ...DEFAULT_APP_OPTIONS, joinAnimation: 'dip' });
    });

    expect(within(slot).queryByTestId('foundation-pulse-glow')).toBeNull();
  });
});

/** Runs of the 300 ms dip; the card's own landing animation uses another duration. */
function dipRuns(timing: jest.SpyInstance) {
  return timing.mock.calls.filter(([, config]) => config.duration === 300).length;
}

describe('GameScreen tableau pulse', () => {
  const level = createLevelFromSpec({
    id: 'level-waste-move',
    name: 'Waste Move',
    moves: 20,
    foundationSlots: 1,
    categories: [{ id: 'letters', name: 'Letters', words: ['Alpha', 'Bravo', 'Charlie'] }],
    tableau: [
      [wordCardId('letters', 'Alpha')],
      [wordCardId('letters', 'Charlie'), categoryCardId('letters')],
    ],
    drawPile: [wordCardId('letters', 'Bravo')],
  });
  const ALPHA = cardId(wordCardId('letters', 'Alpha'));
  const BRAVO = cardId(wordCardId('letters', 'Bravo'));

  async function renderScreen() {
    const services = makeServices([level]);
    const Wrapper = makeWrapper(services);
    const view = await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText(level.name);
    await act(async () => {});
    return view;
  }

  it('pulses a waste card that lands on a same-category word in a column', async () => {
    reduceMotion(false);
    const timing = jest.spyOn(Animated, 'timing');
    await renderScreen();
    const user = userEvent.setup();
    await user.press(screen.getByTestId('draw-pile-button'));
    timing.mockClear();

    await user.press(screen.getByTestId(`waste-card-${BRAVO}`));
    await user.press(screen.getByTestId(`tableau-card-${ALPHA}`));

    expect(screen.getByTestId('tableau-column-0')).toBeOnTheScreen();
    expect(dipRuns(timing)).toBe(1);
  });

  it('plays no pulse under Reduce Motion', async () => {
    reduceMotion(true);
    const timing = jest.spyOn(Animated, 'timing');
    await renderScreen();
    const user = userEvent.setup();
    await user.press(screen.getByTestId('draw-pile-button'));
    timing.mockClear();

    await user.press(screen.getByTestId(`waste-card-${BRAVO}`));
    await user.press(screen.getByTestId(`tableau-card-${ALPHA}`));

    expect(dipRuns(timing)).toBe(0);
  });
});
