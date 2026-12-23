import AsyncStorage from '@react-native-async-storage/async-storage';
import { Animated, BackHandler, Platform } from 'react-native';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { AsyncStorageGameRepository } from '@/infrastructure/repositories/async-storage-game-repository';
import { asyncStorageAdapter } from '@/infrastructure/storage/key-value-storage';
import { PAN_DURATION_MS } from '@/presentation/navigation/screen-transition';
import { freshSave } from '@tests/support/fixtures/generation';

// The real layout, routes and stack: a level search must end with the screen that started it, also
// while that screen is still mounted for its slide out (ADR-0033).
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

// Holds the search between two seeds until the test lets it go on.
const mockGate: { waiting: (() => void)[]; now: number } = { waiting: [], now: 0 };
jest.mock('@/infrastructure/clock/system-generation-clock', () => ({
  systemGenerationClock: {
    now: () => mockGate.now,
    yield: () => new Promise<void>((resolve) => mockGate.waiting.push(resolve)),
  },
}));

// The time limit has passed, so the search ends as soon as it goes on.
async function releaseSearch() {
  await act(async () => {
    mockGate.now += 60_000;
    mockGate.waiting.splice(0).forEach((resolve) => resolve());
  });
}

const savedLevelId = async () =>
  (await new AsyncStorageGameRepository(asyncStorageAdapter, console).load())?.level.id;

const mounted = (testId: string) =>
  screen.queryAllByTestId(testId, { includeHiddenElements: true }).length > 0;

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
  mockGate.waiting = [];
  mockGate.now = 0;
  await new AsyncStorageGameRepository(asyncStorageAdapter, console).save(freshSave(7, 'hard'));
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

describe('Leaving a screen while a level is generated', () => {
  it.each(['in-app', 'hardware'])(
    'cancels the Custom search on %s Back and keeps the saved game',
    async (button) => {
      await startScreen();
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      const oldLevelId = await savedLevelId();
      await user.press(screen.getByTestId('custom-button'));
      await advance(PAN_DURATION_MS * 2);
      await user.press(screen.getByTestId('custom-generate'));
      await user.press(screen.getByTestId('confirm-modal-confirm'));
      expect(mockGate.waiting).toHaveLength(1);

      if (button === 'in-app') {
        await user.press(screen.getByTestId('custom-back'));
      } else {
        await act(async () => pressHardwareBack());
      }
      await advance(PAN_DURATION_MS / 4);
      expect(mounted('custom-back')).toBe(true);
      await releaseSearch();
      await advance(PAN_DURATION_MS * 2);

      expect(currentRouter.getPathname()).toBe('/');
      expect(await savedLevelId()).toBe(oldLevelId);
      expect(screen.getByTestId('continue-button')).toHaveTextContent(/Schwer/);
    },
  );

  it('cancels the search when another screen opens over the start screen', async () => {
    await startScreen();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const oldLevelId = await savedLevelId();
    await user.press(screen.getByTestId('difficulty-easy'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));
    expect(mockGate.waiting).toHaveLength(1);

    await open('/settings');
    await releaseSearch();
    await advance(PAN_DURATION_MS * 2);

    expect(currentRouter.getPathname()).toBe('/settings');
    expect(await savedLevelId()).toBe(oldLevelId);
  });
});
