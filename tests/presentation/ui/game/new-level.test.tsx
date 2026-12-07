import { act, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';
import { LevelGenerationFailedError } from '@/application/errors';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { CreateGeneratedGameResult } from '@/application/use-cases/create-generated-game';
import GameRoute from '@/app/game/[levelId]';
import { customConfig, DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import { GENERATOR_VERSION, type Difficulty } from '@/domain/generation/difficulty-config';
import { generateLevel } from '@/domain/generation/generate-level';
import { replaySolution } from '@/domain/generation/replay-solution';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { JsonLevelRepository } from '@/infrastructure/repositories/json-level-repository';
import type { AppServices } from '@/infrastructure/services/composition-root';
import { GameScreen } from '@/presentation/screens/game-screen';
import type { InMemoryGameRepository } from '@tests/support/fakes/in-memory-repositories';
import { freshSave } from '@tests/support/fixtures/generation';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const mockReplace = jest.fn();
let mockLevelId = '';

jest.mock('expo-router', () => ({
  router: {
    replace: (href: unknown) => mockReplace(href),
    back: () => undefined,
    canGoBack: () => false,
  },
  useLocalSearchParams: () => ({ levelId: mockLevelId }),
}));

jest.setTimeout(20000);

const DEALING = 'Dealing a new level…';
const FAILURE = 'Could not generate the Easy level.';

let appStateHandlers: ((status: AppStateStatus) => void)[];

beforeEach(() => {
  mockReplace.mockClear();
  appStateHandlers = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _event: string,
    handler: (status: AppStateStatus) => void,
  ) => {
    appStateHandlers.push(handler);
    return { remove: () => undefined };
  }) as never);
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function enterBackground() {
  await act(async () => {
    appStateHandlers.forEach((handler) => handler('background'));
  });
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (cause: Error) => void = () => undefined;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const generationError = () => new LevelGenerationFailedError('easy', 'NO_COMPATIBLE_CATEGORIES');

/** A generated game finished with the generator's own solution. */
function completedSave(seed: number, difficulty: Difficulty): GameSaveV2 {
  const generated = generateLevel(seed, difficulty, TEST_WORD_BANK);
  if (!generated.ok) {
    throw new Error(`Seed ${seed} (${difficulty}) failed: ${generated.reason}`);
  }
  const replayed = replaySolution(generated.level, generated.solution);
  if (!replayed.ok) {
    throw new Error(`Seed ${seed} (${difficulty}) did not replay: ${replayed.reason}`);
  }

  return { ...freshSave(seed, difficulty), state: replayed.state };
}

/** A Custom game as `createCustomGame` saves it: the first seed that makes a level from the starting settings. */
function customSave(): GameSaveV2 {
  const config = customConfig(DEFAULT_CUSTOM_SETTINGS);
  for (let seed = 1; seed <= 100; seed += 1) {
    const generated = generateLevel(seed, 'custom', TEST_WORD_BANK, { config });
    if (generated.ok) {
      return {
        level: generated.level,
        generation: { seed, difficulty: 'custom', generatorVersion: GENERATOR_VERSION },
        state: initializeGameState(generated.level),
      };
    }
  }

  throw new Error('No seed from 1 to 100 makes a Custom level from the starting settings.');
}

/** Services whose `createGeneratedGame` is a mock around the real one. New seeds are always 1. */
function setup(saved: GameSaveV2 | null, levels: readonly LevelDefinition[] = []) {
  const services = makeServices(levels, saved);
  const create = services.createGeneratedGame;
  const generate = jest.fn(create);

  return {
    services: { ...services, createGeneratedGame: generate },
    games: services.games as InMemoryGameRepository,
    generate,
    create,
  };
}

async function renderScreen(services: AppServices, levelId: string) {
  const user = userEvent.setup();
  const onNewLevel = jest.fn();
  const onExit = jest.fn();
  const Wrapper = makeWrapper(services);
  const { unmount } = await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={levelId} onNewLevel={onNewLevel} onExit={onExit} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByTestId('game-menu-button');

  return { user, onNewLevel, onExit, unmount };
}

type User = ReturnType<typeof userEvent.setup>;

/** Presses a button that must exist, so a missing one fails as an assertion. */
async function press(user: User, testID: string) {
  expect(screen.queryByTestId(testID)).toBeVisible();
  await user.press(screen.getByTestId(testID));
}

function expectLabel(testID: string, label: string) {
  expect(screen.queryByTestId(testID)).toBeVisible();
  expect(within(screen.getByTestId(testID)).queryByText(label)).toBeVisible();
}

async function openMenuNewLevel(user: User) {
  await press(user, 'game-menu-button');
  await press(user, 'menu-new-level-button');
}

async function loadShippedLevel(levelId: string): Promise<LevelDefinition> {
  const level = await new JsonLevelRepository().load(levelId);
  if (level === null) {
    throw new Error(`Shipped level "${levelId}" is missing.`);
  }
  return level;
}

describe('New level from the win overlay', () => {
  it('generates the same difficulty without asking and reports the new level ID', async () => {
    const saved = completedSave(7, 'medium');
    const { services, games, generate } = setup(saved);
    const { user, onNewLevel } = await renderScreen(services, saved.level.id);

    expectLabel('completion-new-level-button', 'New level');
    expectLabel('completion-levels-button', 'Home');
    expect(screen.queryByTestId('completion-next-button')).toBeNull();
    await press(user, 'completion-new-level-button');

    await waitFor(() => expect(onNewLevel).toHaveBeenCalledWith('gen-medium-1'));
    expect(onNewLevel).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls).toEqual([['medium']]);
    expect(games.saved?.level.id).toBe('gen-medium-1');
    expect(screen.queryByTestId('new-level-confirm-modal')).toBeNull();
  });

  it('is busy while generating, then shows the failure and retries', async () => {
    const saved = completedSave(7, 'easy');
    const { services, generate } = setup(saved);
    const pending = deferred<CreateGeneratedGameResult>();
    generate.mockImplementationOnce(() => pending.promise);
    const { user, onNewLevel, onExit } = await renderScreen(services, saved.level.id);

    await press(user, 'completion-new-level-button');

    expectLabel('completion-new-level-button', DEALING);
    for (const testID of [
      'completion-new-level-button',
      'completion-replay-button',
      'completion-levels-button',
    ]) {
      expect(screen.getByTestId(testID)).toBeDisabled();
      await user.press(screen.getByTestId(testID));
    }
    expect(generate).toHaveBeenCalledTimes(1);
    expect(onExit).not.toHaveBeenCalled();
    expect(screen.getByTestId('level-completed-overlay')).toBeVisible();

    await act(async () => {
      pending.reject(generationError());
    });

    const overlay = screen.getByTestId('level-completed-overlay');
    expect(within(overlay).getByText(FAILURE)).toBeVisible();
    expectLabel('completion-new-level-button', 'New level');
    expect(screen.getByTestId('completion-new-level-button')).toBeEnabled();
    expect(screen.getByTestId('completion-replay-button')).toBeEnabled();
    expect(screen.getByTestId('completion-levels-button')).toBeEnabled();
    expect(onNewLevel).not.toHaveBeenCalled();

    await press(user, 'completion-new-level-button');

    await waitFor(() => expect(onNewLevel).toHaveBeenCalledWith('gen-easy-1'));
    expect(generate.mock.calls).toEqual([['easy'], ['easy']]);
  });

  it('does not let a background flush overwrite the new save', async () => {
    const saved = completedSave(7, 'easy');
    const { services, games } = setup(saved);
    const { user, onNewLevel } = await renderScreen(services, saved.level.id);

    await press(user, 'completion-new-level-button');
    await waitFor(() => expect(onNewLevel).toHaveBeenCalledWith('gen-easy-1'));
    await enterBackground();

    expect(games.saved?.level.id).toBe('gen-easy-1');
  });
});

describe('New level from the game menu', () => {
  it('asks first: cancel keeps the game, confirm generates the same difficulty', async () => {
    const saved = freshSave(7, 'hard');
    const { services, games, generate } = setup(saved);
    const { user, onNewLevel } = await renderScreen(services, saved.level.id);
    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(games.saved?.state.movesRemaining).toBe(saved.level.moves - 1));
    const inProgress = games.saved;

    await press(user, 'game-menu-button');
    expectLabel('menu-new-level-button', 'New level');
    expectLabel('menu-exit-button', 'Back to home');
    await press(user, 'menu-new-level-button');

    expect(screen.queryByTestId('menu-modal')).toBeNull();
    const modal = screen.getByTestId('new-level-confirm-modal');
    expect(within(modal).getByText('Start a new level?')).toBeVisible();
    expectLabel('confirm-modal-confirm', 'New level');
    expectLabel('confirm-modal-cancel', 'Keep playing');
    await press(user, 'confirm-modal-cancel');

    expect(screen.queryByTestId('new-level-confirm-modal')).toBeNull();
    expect(generate).not.toHaveBeenCalled();
    expect(games.saved).toBe(inProgress);

    await openMenuNewLevel(user);
    await press(user, 'confirm-modal-confirm');

    await waitFor(() => expect(onNewLevel).toHaveBeenCalledWith('gen-hard-1'));
    expect(onNewLevel).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls).toEqual([['hard']]);
    expect(games.saved?.level.id).toBe('gen-hard-1');
  });

  it('keeps the dialog busy while generating, then offers Try again', async () => {
    const saved = freshSave(7, 'easy');
    const { services, generate } = setup(saved);
    const pending = deferred<CreateGeneratedGameResult>();
    generate.mockImplementationOnce(() => pending.promise);
    const { user, onNewLevel } = await renderScreen(services, saved.level.id);
    await openMenuNewLevel(user);

    await press(user, 'confirm-modal-confirm');

    expect(screen.getByTestId('new-level-confirm-modal')).toBeVisible();
    expectLabel('confirm-modal-confirm', DEALING);
    for (const testID of ['confirm-modal-confirm', 'confirm-modal-cancel']) {
      expect(screen.getByTestId(testID)).toBeDisabled();
      await user.press(screen.getByTestId(testID));
    }
    expect(screen.getByTestId('new-level-confirm-modal')).toBeVisible();
    expect(generate).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.reject(generationError());
    });

    const modal = screen.getByTestId('new-level-confirm-modal');
    expect(within(modal).getByText(FAILURE)).toBeVisible();
    expectLabel('confirm-modal-confirm', 'Try again');
    expect(screen.getByTestId('confirm-modal-confirm')).toBeEnabled();
    expect(screen.getByTestId('confirm-modal-cancel')).toBeEnabled();
    expect(onNewLevel).not.toHaveBeenCalled();

    await press(user, 'confirm-modal-confirm');

    await waitFor(() => expect(onNewLevel).toHaveBeenCalledWith('gen-easy-1'));
    expect(generate.mock.calls).toEqual([['easy'], ['easy']]);
  });

  it('leaves the game playable after Keep playing on a failure', async () => {
    const saved = freshSave(7, 'easy');
    const { services, games, generate } = setup(saved);
    generate.mockRejectedValueOnce(generationError());
    const { user, onNewLevel } = await renderScreen(services, saved.level.id);
    await openMenuNewLevel(user);
    await press(user, 'confirm-modal-confirm');
    expect(await screen.findByText(FAILURE)).toBeVisible();

    await press(user, 'confirm-modal-cancel');

    expect(screen.queryByTestId('new-level-confirm-modal')).toBeNull();
    expect(games.saved).toBe(saved);
    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(games.saved?.state.movesRemaining).toBe(saved.level.moves - 1));
    expect(games.saved?.level.id).toBe(saved.level.id);
    expect(onNewLevel).not.toHaveBeenCalled();
  });

  it('accepts no action and saves nothing from the old game once generation starts', async () => {
    const saved = freshSave(7, 'hard');
    const { services, games, generate, create } = setup(saved);
    const start = deferred<void>();
    const finish = deferred<void>();
    generate.mockImplementationOnce(async (difficulty) => {
      await start.promise;
      const result = await create(difficulty);
      await finish.promise;
      return result;
    });
    const { user, onNewLevel } = await renderScreen(services, saved.level.id);
    // Before New level, a background event does flush the game.
    await enterBackground();
    await waitFor(() => expect(games.saveCount).toBe(1));

    await openMenuNewLevel(user);
    await press(user, 'confirm-modal-confirm');
    await enterBackground();
    await user.press(screen.getByTestId('draw-pile-button', { includeHiddenElements: true }));

    expect(games.saveCount).toBe(1);

    // The new game is saved, but the screen has not been told yet.
    await act(async () => {
      start.resolve();
    });
    await waitFor(() => expect(games.saved?.level.id).toBe('gen-hard-1'));
    await enterBackground();

    expect(games.saved?.level.id).toBe('gen-hard-1');

    await act(async () => {
      finish.resolve();
    });
    await waitFor(() => expect(onNewLevel).toHaveBeenCalledWith('gen-hard-1'));
    await enterBackground();

    expect(games.saved?.level.id).toBe('gen-hard-1');
    expect(games.saveCount).toBe(2);
  });
});

describe('New level and the screen', () => {
  // Live regions are Android-only; VoiceOver on iOS hears only explicit announcements.
  it('announces dealing and a failed generation to the screen reader', async () => {
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => undefined);
    // The React Native Jest setup shares one mock across tests.
    announce.mockClear();
    const saved = completedSave(7, 'easy');
    const { services, generate } = setup(saved);
    const pending = deferred<CreateGeneratedGameResult>();
    generate.mockImplementationOnce(() => pending.promise);
    const { user } = await renderScreen(services, saved.level.id);
    expect(announce).not.toHaveBeenCalled();

    await press(user, 'completion-new-level-button');

    expect(announce.mock.calls).toEqual([[DEALING]]);

    await act(async () => {
      pending.reject(generationError());
    });

    expect(announce.mock.calls).toEqual([[DEALING], [FAILURE]]);
  });

  it('does not report a level that arrives after the screen unmounted', async () => {
    const saved = completedSave(7, 'easy');
    const { services, games, generate, create } = setup(saved);
    const gate = deferred<void>();
    generate.mockImplementationOnce(async (difficulty) => {
      await gate.promise;
      return create(difficulty);
    });
    const { user, onNewLevel, unmount } = await renderScreen(services, saved.level.id);
    await press(user, 'completion-new-level-button');

    await unmount();
    await act(async () => {
      gate.resolve();
      await generate.mock.results[0]?.value;
    });

    expect(games.saved?.level.id).toBe('gen-easy-1');
    expect(onNewLevel).not.toHaveBeenCalled();
  });

  it('restarts a generated game on the same level', async () => {
    const saved = freshSave(7, 'easy');
    const { services, games, generate } = setup(saved);
    const { user } = await renderScreen(services, saved.level.id);
    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(games.saved?.state.movesRemaining).toBe(saved.level.moves - 1));

    await press(user, 'game-menu-button');
    await press(user, 'menu-restart-button');
    await press(user, 'confirm-modal-confirm');

    await waitFor(() => expect(games.saved?.state.movesRemaining).toBe(saved.level.moves));
    expect(games.saved?.level.id).toBe(saved.level.id);
    expect(generate).not.toHaveBeenCalled();
  });

  it('offers no New level when a generated game is out of moves', async () => {
    const fresh = freshSave(7, 'easy');
    const saved: GameSaveV2 = {
      ...fresh,
      state: { ...fresh.state, movesRemaining: 0, status: GAME_STATUS.OUT_OF_MOVES },
    };
    const { services } = setup(saved);
    await renderScreen(services, saved.level.id);

    const overlay = screen.getByTestId('out-of-moves-overlay');
    expect(within(overlay).queryByText('New level')).toBeNull();
    expect(screen.queryByTestId('completion-new-level-button')).toBeNull();
    expectLabel('out-of-moves-levels-button', 'Home');
  });

  it('offers no New level in the menu of a shipped level', async () => {
    const level = await loadShippedLevel('level-001');
    const { services } = setup(null, [level]);
    const { user } = await renderScreen(services, level.id);

    await press(user, 'game-menu-button');

    expect(screen.getByTestId('menu-restart-button')).toBeVisible();
    expect(screen.queryByTestId('menu-new-level-button')).toBeNull();
  });

  it('offers no New level in the menu of a Custom game', async () => {
    const saved = customSave();
    const { services } = setup(saved);
    const { user } = await renderScreen(services, saved.level.id);

    await press(user, 'game-menu-button');

    expect(screen.getByTestId('menu-restart-button')).toBeVisible();
    expect(screen.queryByTestId('menu-new-level-button')).toBeNull();
  });

  it('keeps Next level on the win overlay of a shipped level', async () => {
    const level1 = await loadShippedLevel('level-001');
    const level2 = await loadShippedLevel('level-002');
    const state = buildShippedLevelSolution(level1).finalState;
    const { services } = setup({ level: level1, generation: null, state }, [level1, level2]);
    await renderScreen(services, level1.id);

    expect(await screen.findByTestId('completion-next-button')).toBeVisible();
    expect(screen.queryByTestId('completion-new-level-button')).toBeNull();
  });
});

describe('Game route', () => {
  it('replaces the route with the new level', async () => {
    const saved = completedSave(7, 'easy');
    const { services } = setup(saved);
    mockLevelId = saved.level.id;
    const user = userEvent.setup();
    const Wrapper = makeWrapper(services);
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameRoute />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByTestId('level-completed-overlay');

    await press(user, 'completion-new-level-button');

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/game/[levelId]',
        params: { levelId: 'gen-easy-1' },
      }),
    );
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });
});
