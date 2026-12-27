import type { ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { BackHandler } from 'react-native';
import { AsyncStorageGameRepository } from '@/infrastructure/repositories/async-storage-game-repository';
import { asyncStorageAdapter } from '@/infrastructure/storage/key-value-storage';
import { de } from '@/presentation/i18n/strings-de';
import { en } from '@/presentation/i18n/strings-en';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { freshSave } from '@tests/support/fixtures/generation';

// The real layout, routes and storage: a part that cannot be drawn must leave a way back to the
// start screen (`docs/game-rules.md` §12.10).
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

/** The parts that throw while they are drawn. */
const mockBroken = new Set<string>();

jest.mock('@/presentation/components/game-view', () => {
  const actual = jest.requireActual('@/presentation/components/game-view');
  return {
    ...actual,
    GameView: (props: object) => {
      if (mockBroken.has('game')) throw new Error('game broke');
      return <actual.GameView {...props} />;
    },
  };
});

jest.mock('@/presentation/screens/difficulty-picker-screen', () => {
  const actual = jest.requireActual('@/presentation/screens/difficulty-picker-screen');
  return {
    ...actual,
    DifficultyPickerScreen: (props: object) => {
      if (mockBroken.has('start')) throw new Error('start broke');
      return <actual.DifficultyPickerScreen {...props} />;
    },
  };
});

jest.mock('@/presentation/themes/theme-background', () => ({
  ThemeBackground: (): ReactNode => {
    if (mockBroken.has('background')) throw new Error('art broke');
    return null;
  },
}));

// Called by the root layout itself, outside every screen.
jest.mock('@/presentation/hooks/use-sound-banks', () => ({
  useSoundBanks: () => {
    if (mockBroken.has('layout')) throw new Error('layout broke');
  },
}));

let warn: jest.SpyInstance;
let error: jest.SpyInstance;
let gamePath: string;

beforeEach(async () => {
  mockBroken.clear();
  await AsyncStorage.clear();
  const save = freshSave(7, 'hard');
  await new AsyncStorageGameRepository(asyncStorageAdapter, console).save(save);
  gamePath = `/game/${save.level.id}`;
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  // React reports caught errors through console.error itself.
  error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
  error.mockRestore();
});

const logged = (message: string) =>
  warn.mock.calls.filter(([, cause]) => (cause as Error | undefined)?.message === message).length;

const recoveryShown = () => screen.queryByTestId('recovery-screen') !== null;

let currentRouter: Awaited<ReturnType<typeof renderRouter>>;

async function open(path: string) {
  currentRouter = await renderRouter(routes, { initialUrl: path });
}

async function press(testId: string) {
  await userEvent.press(await screen.findByTestId(testId));
}

const backToStart = () => press('recovery-back-to-start');

describe('a screen that cannot be drawn', () => {
  it('leads back to the start screen, where a new game replaces the broken one', async () => {
    mockBroken.add('game');
    await open('/');

    await press('continue-button');
    await screen.findByText(de.recovery.title);
    expect(logged('game broke')).toBe(1);

    await backToStart();
    await waitFor(() => expect(recoveryShown()).toBe(false));
    expect(currentRouter.getPathname()).toBe('/');

    await press('continue-button');
    await screen.findByTestId('recovery-screen');
    await backToStart();
    await waitFor(() => expect(recoveryShown()).toBe(false));
    expect(currentRouter.getPathname()).toBe('/');

    mockBroken.clear();
    await press('difficulty-easy');
    await press('confirm-modal-confirm');
    expect(currentRouter.getPathname()).toBe('/game/new');
    await waitFor(
      () => expect(screen.queryAllByTestId(/^tableau-card-/).length).toBeGreaterThan(0),
      { timeout: 60_000 },
    );
  }, 90_000);

  it('leads to the start screen when there is none below', async () => {
    mockBroken.add('game');
    await open(gamePath);

    await backToStart();

    await screen.findByTestId('continue-button');
    expect(currentRouter.getPathname()).toBe('/');
    expect(router.canGoBack()).toBe(false);
  });

  it('plays Tap once on the hardware back button, which returns to the start screen', async () => {
    const handlers: Parameters<typeof BackHandler.addEventListener>[1][] = [];
    const listen = jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation((_event, handler) => {
        handlers.push(handler);
        return { remove: () => handlers.splice(handlers.indexOf(handler), 1) };
      });
    mockBroken.add('game');
    await open('/');
    await press('continue-button');
    await screen.findByTestId('recovery-screen');
    const play = soundPlayer.play as jest.Mock;
    play.mockClear();

    // The newest handler that takes the press wins, as on Android.
    await act(async () => {
      [...handlers].reverse().some((handler) => handler(undefined as never));
    });

    expect(play.mock.calls).toEqual([['tap']]);
    await waitFor(() => expect(currentRouter.getPathname()).toBe('/'));
    listen.mockRestore();
  });

  it("speaks the player's language", async () => {
    await open('/settings');
    await press('settings-language-en');
    mockBroken.add('game');

    await act(async () => router.push(gamePath as never));

    await screen.findByText(en.recovery.title);
  });

  it('draws the start screen again when that is the one that failed', async () => {
    mockBroken.add('start');
    await open('/');
    await screen.findByTestId('recovery-screen');

    mockBroken.clear();
    await backToStart();

    await screen.findByTestId('continue-button');
  });
});

describe('a failure around the screens', () => {
  it.each(['/', '/settings', 'the game'])('at launch on %s can be recovered from', async (path) => {
    mockBroken.add('layout');
    await open(path === 'the game' ? gamePath : path);

    await screen.findByText(de.recovery.title);
    expect(logged('layout broke')).toBe(1);

    mockBroken.clear();
    await backToStart();

    await screen.findByTestId('continue-button');
    expect(currentRouter.getPathname()).toBe('/');
  });

  it('while the app is in use returns to the start screen', async () => {
    await open('/');
    await screen.findByTestId('continue-button');
    mockBroken.add('layout');

    await act(async () => router.push('/settings'));
    await screen.findByTestId('recovery-screen');
    mockBroken.clear();
    await backToStart();

    await screen.findByTestId('continue-button');
    expect(currentRouter.getPathname()).toBe('/');
    expect(router.canGoBack()).toBe(false);
  });

  it('leaves the app usable on a plain background when only the art fails', async () => {
    mockBroken.add('background');
    await open('/');

    await screen.findByTestId('continue-button');
    expect(recoveryShown()).toBe(false);
    expect(logged('art broke')).toBe(1);
  });

  it('draws the art again once the player picks another theme', async () => {
    mockBroken.add('background');
    await open('/settings');
    await screen.findByTestId('settings-theme-classic-felt');
    expect(screen.queryByTestId('panning-background')).toBeNull();

    mockBroken.clear();
    await press('settings-theme-classic-felt');

    await screen.findByTestId('panning-background');
  });
});
