import AsyncStorage from '@react-native-async-storage/async-storage';
import { Animated, BackHandler, Platform } from 'react-native';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { userEvent } from '@testing-library/react-native';
import { PAN_DURATION_MS } from '@/presentation/navigation/screen-transition';
import { router } from 'expo-router';

// The real root layout and the real routes, so the real stack runs. Jest has no Android renderer,
// so this pins the cause of SOL-56: the leaving screen must stay mounted until its slide ends.
// Under the native stack it is unmounted the moment Back is pressed.
const routes = {
  _layout: require('@/app/_layout'),
  index: require('@/app/index'),
  settings: require('@/app/settings'),
  custom: require('@/app/custom'),
  options: require('@/app/options'),
  'game/[levelId]': require('@/app/game/[levelId]'),
};

// Jest turns React Native's animations into instant ones, and its native animation mock ends every
// native-driven animation after 16 ms, whatever its duration. Real JavaScript-driven animation
// (see `useJsDrivenAnimations`) runs on the (fake) clock instead, so the slide takes the 400 ms it
// is given.
jest.mock('react-native/Libraries/Utilities/Platform', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/Platform');
  Object.defineProperty(actual.default, 'isDisableAnimations', { get: () => false });
  return actual;
});

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => undefined),
  hide: jest.fn(),
  hideAsync: jest.fn(async () => undefined),
}));

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { preload: jest.fn(), setBanks: jest.fn(), play: jest.fn() },
  configureAudio: jest.fn(),
}));

const HALF_SLIDE_MS = PAN_DURATION_MS / 2;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

type BackHandlerFn = Parameters<typeof BackHandler.addEventListener>[1];
const backHandlers: BackHandlerFn[] = [];

/** The phone's back button: the newest handler that takes it wins, as on Android. */
function pressHardwareBack() {
  for (const handler of [...backHandlers].reverse()) {
    if (handler(undefined as never)) {
      return;
    }
  }
}

let currentRouter: Awaited<ReturnType<typeof renderRouter>>;

async function startScreen() {
  currentRouter = await renderRouter(routes, { initialUrl: '/' });
  await advance(PAN_DURATION_MS);
  await screen.findByTestId('difficulty-easy');
}

// The board is the 3D one by default; either board sits in the board area.
// A card on its way out is already hidden from accessibility: only "still mounted" is asked.
const HIDDEN_TOO = { includeHiddenElements: true };
const mounted = (testId: string) => screen.queryAllByTestId(testId, HIDDEN_TOO).length > 0;

const boardCards = () => screen.queryAllByTestId('board-area', HIDDEN_TOO);

/** Starts an Easy game from the start screen and lets the slide-in finish. */
async function startEasyGame(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByTestId('difficulty-easy'));
  await waitFor(() => expect(currentRouter.getPathname()).toMatch(/^\/game\/gen-easy-/), {
    timeout: 60000,
  });
  await advance(PAN_DURATION_MS * 2);
  await waitFor(() => expect(boardCards().length).toBeGreaterThan(0), { timeout: 30000 });
}

/** Opens a route from the start screen and lets the slide-in finish. */
async function open(href: string) {
  await act(async () => {
    router.push(href as never);
  });
  await advance(PAN_DURATION_MS * 2);
}

function useJsDrivenAnimations() {
  const timing = Animated.timing;
  jest
    .spyOn(Animated, 'timing')
    .mockImplementation((value, config) => timing(value, { ...config, useNativeDriver: false }));
}

beforeEach(async () => {
  await AsyncStorage.clear();
  // The phone is Android, where a card has no swipe gesture (which would move it to the native driver).
  jest.replaceProperty(Platform, 'OS', 'android');
  useJsDrivenAnimations();
  jest.useFakeTimers();
  backHandlers.length = 0;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    backHandlers.push(handler);
    return {
      remove: () => {
        backHandlers.splice(backHandlers.indexOf(handler), 1);
      },
    };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Back keeps the leaving screen on screen until its slide ends', () => {
  it('slides Settings out with its content (in-app Back)', async () => {
    await startScreen();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.press(screen.getByTestId('picker-settings-button'));
    await advance(PAN_DURATION_MS * 2);
    expect(screen.getByTestId('settings-back')).toBeOnTheScreen();

    await act(async () => {
      router.back();
    });
    await advance(HALF_SLIDE_MS);
    expect(mounted('settings-back')).toBe(true);
    expect(mounted('settings-sound-switch')).toBe(true);

    await advance(PAN_DURATION_MS);
    expect(mounted('settings-back')).toBe(false);
    expect(screen.getByTestId('difficulty-easy')).toBeOnTheScreen();
  });

  it('slides Settings out with its content (hardware back button)', async () => {
    await startScreen();
    await open('/settings');
    expect(screen.getByTestId('settings-back')).toBeOnTheScreen();

    await act(async () => {
      pressHardwareBack();
    });
    await advance(HALF_SLIDE_MS);
    expect(mounted('settings-back')).toBe(true);

    await advance(PAN_DURATION_MS);
    expect(mounted('settings-back')).toBe(false);
  });

  it.each([
    ['/custom', 'custom-back'],
    ['/options', 'options-back'],
  ])('slides %s out with its content', async (href, backTestId) => {
    await startScreen();
    await open(href);
    expect(screen.getByTestId(backTestId)).toBeOnTheScreen();

    await act(async () => {
      router.back();
    });
    await advance(HALF_SLIDE_MS);
    expect(mounted(backTestId)).toBe(true);

    await advance(PAN_DURATION_MS);
    expect(mounted(backTestId)).toBe(false);
  });

  it('goes back from Advanced settings to Settings, and then to the start screen', async () => {
    await startScreen();
    await open('/settings');
    await open('/options');
    expect(screen.getByTestId('options-back')).toBeOnTheScreen();

    await act(async () => {
      pressHardwareBack();
    });
    await advance(PAN_DURATION_MS * 2);
    expect(currentRouter.getPathname()).toBe('/settings');

    await act(async () => {
      pressHardwareBack();
    });
    await advance(PAN_DURATION_MS * 2);
    expect(currentRouter.getPathname()).toBe('/');
  });

  it('slides a game out with its board (menu exit)', async () => {
    await startScreen();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await startEasyGame(user);

    await user.press(screen.getByTestId('game-menu-button'));
    await user.press(screen.getByTestId('menu-exit-button'));
    await advance(HALF_SLIDE_MS);
    expect(boardCards().length).toBeGreaterThan(0);

    await advance(PAN_DURATION_MS);
    expect(boardCards()).toHaveLength(0);
    expect(currentRouter.getPathname()).toBe('/');
  });
});

describe('Next level and New level replace the game', () => {
  async function replaceWithNewLevel(user: ReturnType<typeof userEvent.setup>) {
    await user.press(screen.getByTestId('game-menu-button'));
    await user.press(screen.getByTestId('menu-new-level-button'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));
    await waitFor(() => expect(currentRouter.getSearchParams().replaced).toBe('1'));
  }

  it('clears the replaced mark once the new game has appeared, and Back then slides', async () => {
    await startScreen();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await startEasyGame(user);
    const firstPath = currentRouter.getPathname();

    await replaceWithNewLevel(user);
    expect(currentRouter.getPathname()).not.toBe(firstPath);
    await advance(PAN_DURATION_MS * 2);
    await waitFor(() => expect(currentRouter.getSearchParams().replaced).toBeUndefined());
    await waitFor(() => expect(boardCards().length).toBeGreaterThan(0));

    await user.press(screen.getByTestId('game-back-button'));
    await advance(HALF_SLIDE_MS);
    expect(boardCards().length).toBeGreaterThan(0);

    await advance(PAN_DURATION_MS);
    expect(boardCards()).toHaveLength(0);
    expect(currentRouter.getPathname()).toBe('/');
  });
});

describe('The word bank notice on Settings', () => {
  it('stays through a visit to Advanced settings and is gone after the start screen', async () => {
    await startScreen();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.press(screen.getByTestId('picker-settings-button'));
    await advance(PAN_DURATION_MS * 2);
    await user.press(screen.getByTestId('settings-language-en'));
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-advanced-button'));
    await advance(PAN_DURATION_MS * 2);
    await user.press(screen.getByTestId('options-back'));
    await advance(PAN_DURATION_MS * 2);
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-back'));
    await advance(PAN_DURATION_MS * 2);
    await user.press(screen.getByTestId('picker-settings-button'));
    await advance(PAN_DURATION_MS * 2);
    expect(screen.getByTestId('settings-language-en')).toBeOnTheScreen();
    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();
  });
});
