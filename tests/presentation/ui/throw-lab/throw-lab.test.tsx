import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { AppServices } from '@/application/app-services';
import type { GameSession } from '@/application/game-session';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import { DEFAULT_APP_OPTIONS, readAppOptions } from '@/presentation/options/app-options';
import type { ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { ThrowLabScreen } from '@/presentation/screens/throw-lab-screen';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { measureEveryView } from '@tests/support/ui/board-rects';
import { makeServices, makeWrapper, withUiLanguage } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const SOURCE_RECT: Rect = { x: 0, y: 300, width: 50, height: 70 };
const BOARD_RECT: Rect = { x: 0, y: 0, width: 1000, height: 1000 };

const rectFor = (testID: string | undefined): Rect | null => {
  if (testID === 'foundation-scroll') return { x: 0, y: 0, width: 1000, height: 150 };
  if (testID === 'tableau-scroll') return { x: 0, y: 200, width: 1000, height: 600 };
  const slot = /^foundation-slot-(\d+)$/.exec(testID ?? '');
  if (slot) return { x: Number(slot[1]) * 100, y: 0, width: 90, height: 100 };
  const column = /^tableau-column-(\d+)$/.exec(testID ?? '');
  if (column) return { x: Number(column[1]) * 100, y: 300, width: 90, height: 200 };
  return null;
};

const dragMeasure = async (ref: ViewRef): Promise<Rect | null> => {
  const node = ref.current as unknown as { props?: { testID?: string; collapsable?: boolean } };
  const known = rectFor(node?.props?.testID);
  if (known) return known;
  return node?.props?.collapsable === false ? SOURCE_RECT : BOARD_RECT;
};

async function renderLab(services: AppServices = makeServices([])) {
  const onBack = jest.fn();
  const Wrapper = makeWrapper(services);
  const view = await render(
    <TestSafeArea>
      <Wrapper>
        <ThrowLabScreen onBack={onBack} dragMeasure={dragMeasure} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText('Practice table');
  return { services, onBack, view };
}

const gestureStart = [
  { oldState: State.UNDETERMINED, state: State.BEGAN },
  { oldState: State.BEGAN, state: State.ACTIVE },
];

/** Drags a card from its source centre (25, 335) and lets go. */
async function release(
  id: string,
  translationX: number,
  translationY: number,
  velocityX = 0,
  velocityY = 0,
) {
  const event = { translationX, translationY, velocityX, velocityY };
  await act(async () => {
    fireGestureHandler(getByGestureTestId(`drag-card-${id}`), [
      ...gestureStart,
      { oldState: State.ACTIVE, state: State.ACTIVE, ...event },
      { oldState: State.ACTIVE, state: State.END, ...event },
    ]);
  });
}

const slide = async (key: string, value: number) => {
  await fireEvent(screen.getByTestId(`throw-lab-${key}-slider`), 'RNCSliderValueChange', {
    nativeEvent: { value },
  });
};

/** Runs the animations on fake timers, frame by frame. */
async function advance(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 20) {
    await act(async () => {
      jest.advanceTimersByTime(20);
    });
  }
  await act(async () => {});
}

const valueOf = (key: string) => screen.getByTestId(`throw-lab-${key}-value`);
const movesPill = () => screen.getByTestId('moves-pill');

describe('Throw lab', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the practice table and the six sliders', async () => {
    await renderLab();

    expect(within(movesPill()).getByText('99')).toBeTruthy();
    expect(valueOf('dragThrowSpeed')).toHaveTextContent('900 pt/s');
    expect(valueOf('dragThrowFlightMs')).toHaveTextContent('260 ms');
    expect(valueOf('dragThrowSpin')).toHaveTextContent('15°');
    expect(valueOf('dragTiltDegrees')).toHaveTextContent('10°');
    expect(valueOf('dragGhostScale')).toHaveTextContent('105%');
    expect(valueOf('dragLandingBounce')).toHaveTextContent('8%');
  });

  it('is in the language of the player', async () => {
    const services = withUiLanguage(makeServices([]), 'de');
    const Wrapper = makeWrapper(services);
    await render(
      <TestSafeArea>
        <Wrapper>
          <ThrowLabScreen onBack={jest.fn()} />
        </Wrapper>
      </TestSafeArea>,
    );

    expect(await screen.findByText('Übungstisch')).toBeTruthy();
    expect(screen.getByText('Tisch neu')).toBeTruthy();
  });

  it('saves a slid value and shows it', async () => {
    const { services } = await renderLab();

    await slide('dragThrowSpeed', 1500);

    expect(readAppOptions(services.options.get()).dragThrowSpeed).toBe(1500);
    expect(valueOf('dragThrowSpeed')).toHaveTextContent('1500 pt/s');
  });

  it('writes nothing while a slider stays on the same step', async () => {
    const { services } = await renderLab();
    const set = jest.spyOn(services.options, 'set');

    await slide('dragThrowSpeed', 910);

    expect(set).not.toHaveBeenCalled();
  });

  it('resets only its own six values', async () => {
    const services = makeServices([]);
    await services.options.set({
      ...DEFAULT_APP_OPTIONS,
      dragThrowSpeed: 1500,
      dragLandingBounce: 0.2,
      dragSnapBackMs: 400,
    });
    await renderLab(services);

    await userEvent.setup().press(screen.getByTestId('throw-lab-reset'));

    expect(readAppOptions(services.options.get())).toEqual({
      ...DEFAULT_APP_OPTIONS,
      dragSnapBackMs: 400,
    });
  });

  it('leaves the saved game alone and costs no move', async () => {
    const services = makeServices([createValidLevel()]);
    const before = await services.storage.getItem(STORAGE_KEYS.game);
    await renderLab(services);

    // Column 1 starts at x 100: the fruit card lands on the other fruit card.
    await release('practice-a2', 100, 65);

    expect(within(screen.getByTestId('tableau-column-1')).getByText('Pear')).toBeTruthy();
    expect(within(movesPill()).getByText('99')).toBeTruthy();
    expect(await services.storage.getItem(STORAGE_KEYS.game)).toBe(before);
  });

  it('flies a tapped card as the game does', async () => {
    jest.useFakeTimers();
    const unmeasure = measureEveryView();
    try {
      await renderLab();

      await fireEvent.press(screen.getByTestId('tableau-card-practice-a2'));
      await fireEvent.press(screen.getByTestId('tableau-card-practice-a3'));

      expect(within(screen.getByTestId('tableau-column-1')).getByText('Pear')).toBeTruthy();
      // Both fruit cards fly as one stack.
      expect(screen.getByTestId('card-travel-practice-a1')).toBeTruthy();
    } finally {
      unmeasure();
    }
  });

  it('redeals the table', async () => {
    await renderLab();
    await release('practice-a2', 100, 65);

    await userEvent.setup().press(screen.getByTestId('throw-lab-reset-table'));

    expect(within(screen.getByTestId('tableau-column-0')).getByText('Pear')).toBeTruthy();
  });

  it('throws with Drag help off in the settings', async () => {
    const services = makeServices([]);
    await services.playerSettings.set({
      ...services.playerSettings.get(),
      dragHelpEnabled: false,
    });
    await renderLab(services);

    // Over empty felt, flicked right towards column 1.
    await release('practice-a2', 0, 200, 3000, -500);

    expect(screen.getByTestId('throw-overlay-kind')).toHaveTextContent('Throw');
  });

  it('draws a fast release and clears it at the next pickup', async () => {
    jest.useFakeTimers();
    await renderLab();
    expect(screen.queryByTestId('throw-overlay')).toBeNull();

    await release('practice-a2', 0, 200, 3000, -500);
    await advance(20);

    expect(screen.getByTestId('throw-overlay-kind')).toHaveTextContent('Throw');
    expect(screen.getByTestId('throw-overlay-speed')).toHaveTextContent('3041 pt/s');
    expect(screen.getByTestId('throw-overlay-cone')).toBeTruthy();
    expect(screen.getByTestId('throw-overlay-chosen')).toBeTruthy();

    // Past the flight, so the next card can be picked up.
    await advance(1000);
    await act(async () => {
      // Picked up and cancelled, so nothing new is released.
      fireGestureHandler(getByGestureTestId('drag-card-practice-b1'), [
        ...gestureStart,
        { oldState: State.ACTIVE, state: State.CANCELLED },
      ]);
    });
    await advance(20);

    expect(screen.queryByTestId('throw-overlay')).toBeNull();
  });

  it('draws no cone for a slow release, and says when there is no target', async () => {
    await renderLab();

    await release('practice-a2', 0, 600);

    expect(screen.getByTestId('throw-overlay-kind')).toHaveTextContent('No target');
    expect(screen.queryByTestId('throw-overlay-cone')).toBeNull();
    expect(screen.queryByTestId('throw-overlay-chosen')).toBeNull();
  });

  it('clears the picture when the table is redealt or the sliders fold', async () => {
    await renderLab();
    const user = userEvent.setup();
    await release('practice-a2', 0, 600);

    await user.press(screen.getByTestId('throw-lab-reset-table'));
    expect(screen.queryByTestId('throw-overlay')).toBeNull();

    await release('practice-a2', 0, 600);
    await user.press(screen.getByTestId('throw-lab-sliders'));
    expect(screen.queryByTestId('throw-overlay')).toBeNull();
    expect(screen.queryByTestId('throw-lab-panel')).toBeNull();

    await user.press(screen.getByTestId('throw-lab-sliders'));
    expect(screen.getByTestId('throw-lab-panel')).toBeTruthy();
  });

  it('clears the picture when the board scrolls, because the piles move', async () => {
    await renderLab();
    await release('practice-a2', 0, 600);
    expect(screen.getByTestId('throw-overlay')).toBeTruthy();

    await fireEvent(screen.getByTestId('board-scroll'), 'scrollBeginDrag');

    expect(screen.queryByTestId('throw-overlay')).toBeNull();
  });

  it.each([
    ['at normal speed', false],
    ['four times as slow in slow motion', true],
  ])('flies a thrown card %s', async (_name, slow) => {
    jest.useFakeTimers();
    await renderLab();
    if (slow) {
      await fireEvent.press(screen.getByTestId('throw-lab-slow-motion'));
      expect(screen.getByTestId('throw-lab-slow-motion')).toHaveTextContent('On');
    }
    await release('practice-a2', 0, 200, 3000, -500);

    // Longer than the flight and its bounce at normal speed.
    await advance(DEFAULT_APP_OPTIONS.dragThrowFlightMs * 2);

    expect(screen.queryByTestId('drag-ghost') !== null).toBe(slow);
  });

  it('copies the six values and says so for a moment', async () => {
    jest.useFakeTimers();
    await renderLab();

    await fireEvent.press(screen.getByTestId('throw-lab-copy'));
    await act(async () => {});

    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
      expect.stringContaining('dragThrowSpeed: 900,\ndragThrowFlightMs: 260,'),
    );
    expect(screen.getByTestId('throw-lab-copy')).toHaveTextContent('Copied');

    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('throw-lab-copy')).toHaveTextContent('Copy values');
  });

  it('keeps its label when copying fails', async () => {
    jest.mocked(Clipboard.setStringAsync).mockRejectedValueOnce(new Error('no clipboard'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await renderLab();

    await userEvent.setup().press(screen.getByTestId('throw-lab-copy'));

    expect(screen.getByTestId('throw-lab-copy')).toHaveTextContent('Copy values');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('deals the table again a moment after it is completed', async () => {
    jest.useFakeTimers();
    const services = makeServices([]);
    const restart = jest.fn();
    const createPracticeSession = (): GameSession => {
      const session = services.createPracticeSession();
      return {
        ...session,
        load: async (levelId) => {
          const result = await session.load(levelId);
          return { ...result, state: { ...result.state, status: GAME_STATUS.LEVEL_COMPLETED } };
        },
        restart: () => {
          restart();
          return session.restart();
        },
      };
    };
    await renderLab({ ...services, createPracticeSession });

    await act(async () => {
      jest.advanceTimersByTime(1400);
    });
    expect(restart).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('goes back', async () => {
    const { onBack } = await renderLab();

    await userEvent.setup().press(screen.getByTestId('game-back-button'));

    expect(onBack).toHaveBeenCalled();
  });
});
