import { act, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { LevelGenerationFailedError } from '@/application/errors';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { CreateGeneratedGameResult } from '@/application/use-cases/create-generated-game';
import HomeRoute from '@/app/index';
import { DIFFICULTIES } from '@/domain/generation/difficulty-config';
import { GAME_STATUS, type GameStatus } from '@/domain/value-objects/game-status';
import { STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import type { AppServices } from '@/application/app-services';
import { createAppServices } from '@/infrastructure/services/composition-root';
import type { InMemoryGameRepository } from '@tests/support/fakes/in-memory-repositories';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { freshSave } from '@tests/support/fixtures/generation';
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
    games: services.games as InMemoryGameRepository,
    generate,
  };
}

function withStatus(save: GameSaveV2, status: GameStatus): GameSaveV2 {
  return { ...save, state: { ...save.state, status } };
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function renderPicker(services: AppServices) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <HomeRoute />
      </Wrapper>
    </TestSafeArea>,
  );
  return user;
}

/** Renders the picker and waits until the saved game has been read. */
async function renderReadyPicker(services: AppServices) {
  const user = await renderPicker(services);
  await waitFor(() => expect(screen.getByTestId('difficulty-easy')).toBeEnabled());
  return user;
}

function expectDifficultiesDisabled() {
  for (const difficulty of DIFFICULTIES) {
    expect(screen.getByTestId(`difficulty-${difficulty}`)).toBeDisabled();
  }
}

describe('Difficulty picker', () => {
  it('shows each difficulty with its column count', async () => {
    await renderReadyPicker(setup().services);

    expect(within(screen.getByTestId('difficulty-easy')).getByText('4 columns')).toBeVisible();
    expect(within(screen.getByTestId('difficulty-hard')).getByText('6 columns')).toBeVisible();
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
    const saved = withStatus(freshSave(7, difficulty), status);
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
    const { services, generate } = setup(
      withStatus(freshSave(7, 'easy'), GAME_STATUS.LEVEL_COMPLETED),
    );
    const user = await renderReadyPicker(services);
    expect(screen.queryByTestId('continue-button')).toBeNull();

    await user.press(screen.getByTestId('difficulty-medium'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    expect(generate).toHaveBeenCalledWith('medium');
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
    expect(games.saved).toBe(saved);
    expect(mockPush).not.toHaveBeenCalled();

    await user.press(screen.getByTestId('difficulty-easy'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    expect(generate).toHaveBeenCalledWith('easy');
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

    await user.press(screen.getByTestId('difficulty-easy'));
    await user.press(screen.getByTestId('continue-button'));
    expect(generate).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();

    await act(async () => {
      pending.resolve({ levelId: 'gen-medium-1' });
    });

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(gameRoute('gen-medium-1')));
    await waitFor(() => expect(screen.queryByTestId('picker-busy')).toBeNull());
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
    expect(games.saved).toBe(saved);
    expect(mockPush).not.toHaveBeenCalled();

    const retry = screen.getByTestId('picker-retry');
    expect(within(retry).getByText('Try again')).toBeVisible();
    await user.press(retry);

    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    expect(generate.mock.calls).toEqual([['hard'], ['hard']]);
    expect(games.saved?.generation?.difficulty).toBe('hard');
    expect(mockPush).toHaveBeenCalledWith(gameRoute(games.saved!.level.id));
    expect(screen.queryByTestId('picker-error')).toBeNull();
  });

  it('waits for the saved game and reads it again on refocus', async () => {
    const { services, games, generate } = setup();
    const firstRead = deferred<GameSaveV2 | null>();
    const load = jest.spyOn(games, 'load').mockReturnValue(firstRead.promise);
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

  it('opens the rules, which explain new levels', async () => {
    const { services } = setup();
    const user = await renderReadyPicker(services);

    await user.press(screen.getByTestId('how-to-play-button'));

    expect(within(screen.getByTestId('rules-modal')).getByText('New levels')).toBeVisible();
  });

  describe('Custom row', () => {
    const globals = globalThis as unknown as { __DEV__: boolean };

    afterEach(() => {
      globals.__DEV__ = true;
      delete process.env.EXPO_PUBLIC_DEV_TOOLS;
    });

    it('shows Custom under Hard in a development build and opens the Custom settings', async () => {
      const { services, generate } = setup();
      const user = await renderReadyPicker(services);

      const custom = screen.getByTestId('custom-button');
      expect(within(custom).getByText('Custom game options')).toBeVisible();
      expect(within(custom).getByText('Development only')).toBeVisible();
      await user.press(custom);

      expect(mockPush).toHaveBeenCalledWith('/custom');
      expect(generate).not.toHaveBeenCalled();
    });

    it('draws the development rows paler than the Settings row', async () => {
      const { services } = setup();
      await renderReadyPicker(services);

      expect(screen.getByTestId('picker-settings-button')).not.toHaveStyle({ opacity: 0.6 });
      expect(screen.getByTestId('custom-button')).toHaveStyle({ opacity: 0.6 });
      expect(screen.getByTestId('options-button')).toHaveStyle({ opacity: 0.6 });
    });

    it('shows no Custom row in a release build', async () => {
      globals.__DEV__ = false;
      const { services } = setup();
      await renderReadyPicker(services);

      expect(screen.queryByTestId('custom-button')).toBeNull();
      expect(screen.getByTestId('difficulty-hard')).toBeVisible();
    });

    it('shows Options under Custom in a development build and opens the Options screen', async () => {
      const { services, generate } = setup();
      const user = await renderReadyPicker(services);

      const ids = screen
        .getAllByTestId(/^(custom-button|options-button)$/)
        .map((button) => button.props.testID);
      expect(ids).toEqual(['custom-button', 'options-button']);
      const options = screen.getByTestId('options-button');
      expect(within(options).getByText('Developer options')).toBeVisible();
      expect(within(options).getByText('Development only')).toBeVisible();
      await user.press(options);

      expect(mockPush).toHaveBeenCalledWith('/options');
      expect(generate).not.toHaveBeenCalled();
    });

    it('shows a Settings row in a release build that opens the Settings sheet', async () => {
      globals.__DEV__ = false;
      const { services, generate } = setup();
      const user = await renderReadyPicker(services);

      const settings = screen.getByTestId('picker-settings-button');
      expect(within(settings).getByText('Settings')).toBeVisible();
      expect(within(settings).getByText('Sound, drag help, board, word bank, theme')).toBeVisible();
      await user.press(settings);

      expect(screen.getByTestId('settings-modal')).toBeOnTheScreen();
      expect(screen.getByTestId('settings-word-bank')).toBeOnTheScreen();
      expect(mockPush).not.toHaveBeenCalled();
      expect(generate).not.toHaveBeenCalled();
    });

    it('lists Settings after the difficulties and before the development rows', async () => {
      const { services } = setup();
      await renderReadyPicker(services);

      const ids = screen
        .getAllByTestId(/^(difficulty-hard|picker-settings-button|custom-button|options-button)$/)
        .map((button) => button.props.testID);
      expect(ids).toEqual([
        'difficulty-hard',
        'picker-settings-button',
        'custom-button',
        'options-button',
      ]);
    });

    it('shows no Options row in a release build', async () => {
      globals.__DEV__ = false;
      const { services } = setup();
      await renderReadyPicker(services);

      expect(screen.queryByTestId('options-button')).toBeNull();
    });

    it('shows Custom and Options in a release build when the preview switch is 1', async () => {
      globals.__DEV__ = false;
      process.env.EXPO_PUBLIC_DEV_TOOLS = '1';
      const { services } = setup();
      await renderReadyPicker(services);

      expect(screen.getByTestId('custom-button')).toBeVisible();
      expect(screen.getByTestId('options-button')).toBeVisible();
    });
  });
});
