import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { userEvent } from '@testing-library/react-native';
import { PAN_DURATION_MS } from '@/presentation/navigation/screen-transition';

// The real root layout and routes, so the request, the search and the navigation work together.
const routes = {
  _layout: require('@/app/_layout'),
  index: require('@/app/index'),
  settings: require('@/app/settings'),
  custom: require('@/app/custom'),
  options: require('@/app/options'),
  'throw-lab': require('@/app/throw-lab'),
  'game/[levelId]': require('@/app/game/[levelId]'),
};

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => undefined),
  hide: jest.fn(),
  hideAsync: jest.fn(async () => undefined),
}));

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { preload: jest.fn(), setBanks: jest.fn(), play: jest.fn() },
  configureAudio: jest.fn(),
}));

// `mockFailure` makes the next searches fail at once, as an unreadable word bank does.
let mockFailure: Error | null = null;
jest.mock('@/infrastructure/services/composition-root', () => {
  const actual = jest.requireActual('@/infrastructure/services/composition-root');
  return {
    ...actual,
    createAppServices: () => {
      const services = actual.createAppServices();
      return {
        ...services,
        createCustomGame: (...args: unknown[]) =>
          mockFailure ? Promise.reject(mockFailure) : services.createCustomGame(...args),
        createGeneratedGame: (...args: unknown[]) =>
          mockFailure ? Promise.reject(mockFailure) : services.createGeneratedGame(...args),
      };
    },
  };
});

jest.setTimeout(120000);

let currentRouter: Awaited<ReturnType<typeof renderRouter>>;
let user: ReturnType<typeof userEvent.setup>;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

/** Lets a slide finish. */
const slide = () => advance(PAN_DURATION_MS * 2);

async function startScreen() {
  currentRouter = await renderRouter(routes, { initialUrl: '/' });
  await slide();
  await screen.findByTestId('difficulty-easy');
}

/** Waits until the level is found and its deal has ended (the time cap). */
async function playable() {
  await waitFor(() => expect(screen.queryAllByTestId(/^tableau-card-/).length).toBeGreaterThan(0), {
    timeout: 60000,
  });
  await advance(3000);
  await waitFor(() => expect(screen.queryByTestId('table-shield')).toBeNull());
}

async function startEasyGame() {
  await user.press(screen.getByTestId('difficulty-easy'));
  await playable();
}

async function openCustom() {
  await user.press(screen.getByTestId('custom-button'));
  await slide();
  await waitFor(() => expect(screen.getByTestId('custom-generate')).toBeEnabled());
}

beforeEach(async () => {
  mockFailure = null;
  await AsyncStorage.clear();
  jest.useFakeTimers();
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('starting a game', () => {
  it('opens the game screen at once and plays the level there', async () => {
    await startScreen();

    await user.press(screen.getByTestId('difficulty-easy'));

    expect(currentRouter.getPathname()).toBe('/game/new');
    await playable();
    expect(currentRouter.getPathname()).toBe('/game/new');
  });

  it('goes back during the shuffle, and Continue still opens the old game', async () => {
    await startScreen();
    await startEasyGame();
    await user.press(screen.getByTestId('game-back-button'));
    await slide();
    const save = await AsyncStorage.getAllKeys().then((keys) => AsyncStorage.multiGet(keys));

    await user.press(screen.getByTestId('difficulty-medium'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));
    await user.press(screen.getByTestId('game-back-button'));
    await slide();

    expect(currentRouter.getPathname()).toBe('/');
    await advance(10000);
    expect(await AsyncStorage.getAllKeys().then((keys) => AsyncStorage.multiGet(keys))).toEqual(
      save,
    );
    await screen.findByTestId('continue-button');
    // The real app starts in German.
    expect(screen.getByTestId('continue-button')).toHaveTextContent(/Leicht/);
  });

  it('keeps the new game after Back from the deal, and Continue deals nothing', async () => {
    await startScreen();
    await startEasyGame();
    await user.press(screen.getByTestId('game-back-button'));
    await slide();

    await user.press(await screen.findByTestId('continue-button'));
    await slide();

    expect(currentRouter.getPathname()).toMatch(/^\/game\/gen-easy-/);
    expect(screen.queryByTestId('table-shield')).toBeNull();
    expect(screen.queryByTestId('deal-layer')).toBeNull();
  });

  it('returns to Custom on Back during the shuffle', async () => {
    await startScreen();
    await openCustom();

    await user.press(screen.getByTestId('custom-generate'));
    await user.press(screen.getByTestId('game-back-button'));
    await slide();

    expect(currentRouter.getPathname()).toBe('/custom');
  });

  it('returns to Custom with the error of a search that fails during the slide', async () => {
    mockFailure = new Error('broken');
    await startScreen();
    await openCustom();

    await user.press(screen.getByTestId('custom-generate'));
    await advance(150);
    expect(currentRouter.getPathname()).toBe('/custom');
    await slide();
    await slide();

    expect(screen.getByTestId('custom-error')).toBeTruthy();
    expect(screen.getByTestId('custom-generate')).toBeEnabled();
  });

  it('returns to the start screen with the error, which goes after leaving', async () => {
    mockFailure = new Error('broken');
    await startScreen();

    await user.press(screen.getByTestId('difficulty-easy'));
    await advance(150);
    await slide();
    expect(currentRouter.getPathname()).toBe('/');
    expect(screen.getByTestId('picker-error')).toBeTruthy();
    await user.press(screen.getByTestId('picker-settings-button'));
    await slide();
    await act(async () => router.back());
    await slide();

    expect(screen.queryByTestId('picker-error')).toBeNull();
  });

  it('leaves once when Back is pressed again while the screen slides out', async () => {
    const replace = jest.spyOn(router, 'replace');
    await startScreen();
    await user.press(screen.getByTestId('difficulty-easy'));
    const back = screen.getByTestId('game-back-button');

    await user.press(back);
    await user.press(back);
    await slide();

    expect(currentRouter.getPathname()).toBe('/');
    expect(replace).not.toHaveBeenCalled();
    replace.mockRestore();
  });

  it('sends `/game/new` without a request to the start screen', async () => {
    currentRouter = await renderRouter(routes, { initialUrl: '/game/new' });
    await slide();

    expect(currentRouter.getPathname()).toBe('/');
  });
});
