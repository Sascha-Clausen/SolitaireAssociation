import { act, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import type { Metrics } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { LevelGenerationFailedError } from '@/application/errors';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { CreateGeneratedGameResult } from '@/application/use-cases/create-generated-game';
import HomeRoute from '@/app/index';
import { DIFFICULTIES } from '@/domain/generation/difficulty-config';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import type { AppServices } from '@/application/app-services';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { completedSave, freshSave } from '@tests/support/fixtures/generation';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockFocusEffect: () => void = () => undefined;

// Like the real hook, the callback runs after mount; `refocus` runs it again.
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: {
      push: (href: unknown) => mockPush(href),
      replace: (href: unknown) => mockReplace(href),
    },
    useFocusEffect: (effect: () => void) => {
      mockFocusEffect = effect;
      useEffect(effect, [effect]);
    },
  };
});

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
});

const gameRoute = (levelId: string) => ({ pathname: '/game/[levelId]', params: { levelId } });

function setup(saved: GameSaveV2 | null = null) {
  const services = makeServices([], saved);
  const generate = jest.fn(services.createGeneratedGame);
  return {
    services: { ...services, createGeneratedGame: generate },
    games: services.stored.game,
    generate,
  };
}

/** A save the app keeps: an out-of-moves game also has no moves left. */
function outOfMoves(save: GameSaveV2): GameSaveV2 {
  return {
    ...save,
    state: { ...save.state, movesRemaining: 0, status: GAME_STATUS.OUT_OF_MOVES },
  };
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function renderPicker(services: AppServices, metrics?: Metrics) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea metrics={metrics}>
      <Wrapper>
        <HomeRoute />
      </Wrapper>
    </TestSafeArea>,
  );
  return user;
}

/** Renders the picker and waits until the saved game has been read. */
async function renderReadyPicker(services: AppServices, metrics?: Metrics) {
  const user = await renderPicker(services, metrics);
  await waitFor(() => expect(screen.getByTestId('difficulty-easy')).toBeEnabled());
  return user;
}

function expectDifficultiesDisabled() {
  for (const difficulty of DIFFICULTIES) {
    expect(screen.getByTestId(`difficulty-${difficulty}`)).toBeDisabled();
  }
}

describe('Difficulty picker', () => {
  it('shows the title and the rows, without a subtitle or a How to play button', async () => {
    await renderReadyPicker(setup().services);

    expect(screen.getByTestId('app-title')).toBeOnTheScreen();
    expect(screen.queryByText('New Game')).toBeNull();
    expect(screen.queryByText('Pick a difficulty. Every level is new.')).toBeNull();
    expect(screen.queryByText('How to play')).toBeNull();
    expect(screen.queryByTestId('how-to-play-button')).toBeNull();
  });

  it.each([
    ['difficulty-easy', 'Easy'],
    ['difficulty-medium', 'Medium'],
    ['difficulty-hard', 'Hard'],
    ['custom-button', 'Custom game'],
  ])('shows only its name in the %s row', async (testID, name) => {
    await renderReadyPicker(setup().services);

    // The name and the chevron: no caption under it.
    expect(screen.getByTestId(testID)).toHaveTextContent(`${name}›`);
  });

  it('shows Settings as a small centred button with a gear, no arrow and the fill of the games', async () => {
    await renderReadyPicker(setup().services);

    const settings = screen.getByTestId('picker-settings-button');
    const label = within(settings).getByText('Settings');
    expect(within(settings).queryByText('›')).toBeNull();
    expect(settings).toHaveStyle({ alignSelf: 'center', minHeight: 44 });
    expect(label).toHaveStyle({ fontSize: 16 });
    expect(within(settings).getByTestId('picker-settings-icon')).toBeOnTheScreen();
    const { backgroundColor } = StyleSheet.flatten(screen.getByTestId('custom-button').props.style);
    expect(backgroundColor).toBeTruthy();
    expect(settings).toHaveStyle({ backgroundColor });
  });

  it.each([
    { height: 844, continueHeight: 64, gameHeight: 64 },
    { height: 640, continueHeight: 60, gameHeight: 52 },
  ])(
    'sizes the buttons for a 360 x $height phone with both system bars',
    async ({ height, continueHeight, gameHeight }) => {
      await renderReadyPicker(setup(freshSave(7, 'hard')).services, {
        frame: { x: 0, y: 0, width: 360, height },
        insets: { top: 24, left: 0, right: 0, bottom: 48 },
      });

      expect(await screen.findByTestId('continue-button')).toHaveStyle({
        minHeight: continueHeight,
      });
      for (const id of [...DIFFICULTIES.map((d) => `difficulty-${d}`), 'custom-button']) {
        expect(screen.getByTestId(id)).toHaveStyle({ minHeight: gameHeight });
      }
    },
  );

  it('keeps room for Continue without a saved game, so the buttons never change size', async () => {
    // The regular sizes would fit this height without Continue, but not with it.
    await renderReadyPicker(setup().services, {
      frame: { x: 0, y: 0, width: 360, height: 700 },
      insets: { top: 24, left: 0, right: 0, bottom: 48 },
    });

    expect(screen.queryByTestId('continue-button')).toBeNull();
    expect(screen.getByTestId('difficulty-easy')).toHaveStyle({ minHeight: 52 });
  });

  it('shows only its name on Continue', async () => {
    await renderReadyPicker(setup(freshSave(7, 'hard')).services);

    expect(await screen.findByTestId('continue-button')).toHaveTextContent('Continue (Hard)›');
  });

  it.each(DIFFICULTIES)(
    'starts a new %s game without asking when nothing is saved',
    async (difficulty) => {
      const { services, games } = setup();
      const user = await renderReadyPicker(services);
      expect(screen.queryByTestId('continue-button')).toBeNull();

      await user.press(screen.getByTestId(`difficulty-${difficulty}`));

      await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
      expect(games.saved?.generation?.difficulty).toBe(difficulty);
      expect(mockPush).toHaveBeenCalledWith(gameRoute(games.saved!.level.id));
      expect(screen.queryByTestId('replace-game-modal')).toBeNull();
    },
  );

  it.each([
    { status: GAME_STATUS.PLAYING, difficulty: 'hard' as const, label: 'Continue (Hard)' },
    { status: GAME_STATUS.OUT_OF_MOVES, difficulty: 'easy' as const, label: 'Continue (Easy)' },
  ])('continues a $status game without generating', async ({ status, difficulty, label }) => {
    const fresh = freshSave(7, difficulty);
    const saved = status === GAME_STATUS.OUT_OF_MOVES ? outOfMoves(fresh) : fresh;
    const { services, generate } = setup(saved);
    const user = await renderReadyPicker(services);

    const continueButton = await screen.findByTestId('continue-button');
    expect(within(continueButton).getByText(label)).toBeVisible();
    await user.press(continueButton);

    expect(mockPush).toHaveBeenCalledWith(gameRoute(saved.level.id));
    expect(generate).not.toHaveBeenCalled();
    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
  });

  it('offers no Continue and no confirmation after a completed game', async () => {
    const { services, generate } = setup(completedSave(7, 'easy'));
    const user = await renderReadyPicker(services);
    expect(screen.queryByTestId('continue-button')).toBeNull();

    await user.press(screen.getByTestId('difficulty-medium'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    expect(generate).toHaveBeenCalledWith('medium', expect.any(AbortSignal));
    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
  });

  it('asks before replacing a game in progress', async () => {
    const saved = freshSave(7, 'hard');
    const { services, games, generate } = setup(saved);
    const user = await renderReadyPicker(services);
    await screen.findByTestId('continue-button');

    await user.press(screen.getByTestId('difficulty-easy'));
    expect(
      within(screen.getByTestId('replace-game-modal')).getByText('Start a new game?'),
    ).toBeVisible();
    await user.press(screen.getByTestId('confirm-modal-cancel'));

    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
    expect(generate).not.toHaveBeenCalled();
    expect(games.saved).toEqual(saved);
    expect(games.writeCount).toBe(0);
    expect(mockPush).not.toHaveBeenCalled();

    await user.press(screen.getByTestId('difficulty-easy'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    expect(generate).toHaveBeenCalledWith('easy', expect.any(AbortSignal));
    expect(games.saved?.generation?.difficulty).toBe('easy');
    expect(mockPush).toHaveBeenCalledWith(gameRoute(games.saved!.level.id));
    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
  });

  it('is busy and starts only one generation while generating', async () => {
    const { services, generate } = setup(freshSave(7, 'hard'));
    const pending = deferred<CreateGeneratedGameResult>();
    generate.mockImplementation(() => pending.promise);
    const user = await renderReadyPicker(services);
    await screen.findByTestId('continue-button');
    expect(screen.queryByTestId('picker-busy')).toBeNull();

    await user.press(screen.getByTestId('difficulty-medium'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(screen.getByTestId('picker-busy')).toBeVisible();
    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
    expectDifficultiesDisabled();
    expect(screen.getByTestId('continue-button')).toBeDisabled();
    expect(screen.getByTestId('custom-button')).toBeDisabled();
    expect(screen.getByTestId('picker-settings-button')).toBeDisabled();

    await user.press(screen.getByTestId('difficulty-easy'));
    await user.press(screen.getByTestId('continue-button'));
    await user.press(screen.getByTestId('picker-settings-button'));
    expect(generate).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();

    await act(async () => {
      pending.resolve({ levelId: 'gen-medium-1' });
    });

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(gameRoute('gen-medium-1')));
    await waitFor(() => expect(screen.queryByTestId('picker-busy')).toBeNull());
    expect(screen.getByTestId('picker-settings-button')).toBeEnabled();
  });

  it('shows a failed generation and retries the same difficulty without asking', async () => {
    const saved = freshSave(7, 'easy');
    const { services, games, generate } = setup(saved);
    generate.mockRejectedValueOnce(
      new LevelGenerationFailedError('hard', 'NO_COMPATIBLE_CATEGORIES'),
    );
    const user = await renderReadyPicker(services);
    await screen.findByTestId('continue-button');

    await user.press(screen.getByTestId('difficulty-hard'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    const errorBox = await screen.findByTestId('picker-error');
    expect(within(errorBox).getByText('The level could not be loaded')).toBeVisible();
    expect(within(errorBox).getByText('Could not generate the Hard level.')).toBeVisible();
    expect(screen.queryByTestId('picker-busy')).toBeNull();
    expect(games.saved).toEqual(saved);
    expect(games.writeCount).toBe(0);
    expect(mockPush).not.toHaveBeenCalled();

    const retry = screen.getByTestId('picker-retry');
    expect(within(retry).getByText('Try again')).toBeVisible();
    await user.press(retry);

    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    expect(generate.mock.calls).toEqual([
      ['hard', expect.any(AbortSignal)],
      ['hard', expect.any(AbortSignal)],
    ]);
    expect(games.saved?.generation?.difficulty).toBe('hard');
    expect(mockPush).toHaveBeenCalledWith(gameRoute(games.saved!.level.id));
    expect(screen.queryByTestId('picker-error')).toBeNull();
  });

  it('waits for the saved game and reads it again on refocus', async () => {
    const { services, games, generate } = setup();
    const firstRead = deferred<GameSaveV2 | null>();
    const load = jest.spyOn(services.games, 'load').mockReturnValue(firstRead.promise);
    const user = await renderPicker(services);

    expectDifficultiesDisabled();
    await user.press(screen.getByTestId('difficulty-easy'));
    expect(generate).not.toHaveBeenCalled();

    await act(async () => {
      firstRead.resolve(null);
    });
    await waitFor(() => expect(screen.getByTestId('difficulty-easy')).toBeEnabled());
    expect(screen.queryByTestId('continue-button')).toBeNull();

    load.mockRestore();
    games.saved = freshSave(7, 'easy');
    await act(async () => {
      mockFocusEffect();
    });

    expect(await screen.findByText('Continue (Easy)')).toBeVisible();
  });

  it('treats a version-1 save as no save', async () => {
    const storage = new MemoryStorage();
    storage.write(
      STORAGE_KEYS.game,
      JSON.stringify({ version: 1, data: freshSave(7, 'easy').state }),
    );

    await renderReadyPicker(createAppServices({ storage }));

    for (const difficulty of DIFFICULTIES) {
      expect(screen.getByTestId(`difficulty-${difficulty}`)).toBeEnabled();
    }
    expect(screen.queryByTestId('continue-button')).toBeNull();
    expect(screen.queryByTestId('picker-error')).toBeNull();
  });

  describe('Custom and Settings buttons', () => {
    const globals = globalThis as unknown as { __DEV__: boolean };

    afterEach(() => {
      globals.__DEV__ = true;
    });

    it('shows Custom game in a release build and opens the Custom screen', async () => {
      globals.__DEV__ = false;
      const { services, generate } = setup();
      const user = await renderReadyPicker(services);

      const custom = screen.getByTestId('custom-button');
      expect(within(custom).getByText('Custom game')).toBeVisible();
      expect(custom).not.toHaveStyle({ opacity: 0.6 });
      await user.press(custom);

      expect(mockPush).toHaveBeenCalledWith('/custom');
      expect(generate).not.toHaveBeenCalled();
    });

    it('opens Custom game without asking, even with a game in progress', async () => {
      const { services } = setup(freshSave(7, 'hard'));
      const user = await renderReadyPicker(services);
      await screen.findByTestId('continue-button');

      await user.press(screen.getByTestId('custom-button'));

      expect(screen.queryByTestId('replace-game-modal')).toBeNull();
      expect(mockPush).toHaveBeenCalledWith('/custom');
    });

    it('lists Continue, the difficulties, Custom game and Settings in that order', async () => {
      const { services } = setup(freshSave(7, 'hard'));
      await renderReadyPicker(services);
      await screen.findByTestId('continue-button');

      const ids = screen
        .getAllByTestId(/^(continue-button|difficulty-.*|custom-button|picker-settings-button)$/)
        .map((button) => button.props.testID);
      expect(ids).toEqual([
        'continue-button',
        'difficulty-easy',
        'difficulty-medium',
        'difficulty-hard',
        'custom-button',
        'picker-settings-button',
      ]);
    });

    it('shows a Settings button in a release build that opens the Settings screen', async () => {
      globals.__DEV__ = false;
      const { services, generate } = setup();
      const user = await renderReadyPicker(services);

      const settings = screen.getByTestId('picker-settings-button');
      expect(within(settings).getByText('Settings')).toBeVisible();
      await user.press(settings);

      expect(mockPush).toHaveBeenCalledWith('/settings');
      expect(screen.queryByTestId('settings-modal')).toBeNull();
      expect(generate).not.toHaveBeenCalled();
    });

    it.each([true, false])('shows no options row when __DEV__ is %s', async (dev) => {
      globals.__DEV__ = dev;
      const { services } = setup();
      await renderReadyPicker(services);

      expect(screen.queryByTestId('options-button')).toBeNull();
    });
  });
});
