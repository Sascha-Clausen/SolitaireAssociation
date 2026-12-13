import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { FoundationPulse } from '@/presentation/components/foundation-pulse';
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
  return (
    <FoundationPulse pulseKey={pulseKey} joinAnimation={joinAnimation} radius={8}>
      <Text>Flowers</Text>
    </FoundationPulse>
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

describe('FoundationPulse (docs/game-rules.md §8.2)', () => {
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

describe('FoundationPulse small size', () => {
  function small(pulseKey: number | null, joinAnimation: 'dip' | 'glow') {
    return (
      <FoundationPulse pulseKey={pulseKey} joinAnimation={joinAnimation} radius={8} size="small">
        <Text>Red</Text>
      </FoundationPulse>
    );
  }

  it('plays one dip when the key changes', async () => {
    reduceMotion(false);
    const { rerender, timing } = await renderSettled(small(null, 'dip'));

    await rerender(small(1, 'dip'));

    expect(timing).toHaveBeenCalledTimes(1);
  });

  it('draws a thinner gold ring than the full size', async () => {
    reduceMotion(false);
    await render(small(null, 'glow'));

    expect(screen.getByTestId('foundation-pulse-glow')).toHaveStyle({ borderWidth: 1.5 });
  });

  it('does not animate under Reduce Motion', async () => {
    reduceMotion(true);
    const { rerender, timing } = await renderSettled(small(null, 'dip'));

    await rerender(small(1, 'dip'));

    expect(timing).not.toHaveBeenCalled();
  });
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
