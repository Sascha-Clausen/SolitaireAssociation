import { act, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { AppState, BackHandler, type AppStateStatus } from 'react-native';
import { LevelGenerationFailedError } from '@/application/errors';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { AppServices } from '@/application/app-services';
import type { SearchControl } from '@/application/use-cases/search-control';
import { customConfig, DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import { GENERATOR_VERSION, type Difficulty } from '@/domain/generation/difficulty-config';
import { generateLevel } from '@/domain/generation/generate-level';
import { replaySolution } from '@/domain/generation/replay-solution';
import { initializeGameState } from '@/domain/services/game-initializer';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { GameScreen } from '@/presentation/screens/game-screen';
import type { InMemoryGameRepository } from '@tests/support/fakes/in-memory-repositories';
import { freshSave } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import { skipDeal } from '@tests/support/ui/skip-deal';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

const FAILURE = 'Could not generate the Easy level.';

let appStateHandlers: ((status: AppStateStatus) => void)[];
let backHandlers: (() => boolean | null | undefined)[];

beforeEach(() => {
  appStateHandlers = [];
  backHandlers = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _event: string,
    handler: (status: AppStateStatus) => void,
  ) => {
    appStateHandlers.push(handler);
    return { remove: () => undefined };
  }) as never);
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((
    _event: string,
    handler: () => boolean,
  ) => {
    backHandlers.push(handler);
    return { remove: () => backHandlers.splice(backHandlers.indexOf(handler), 1) };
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

async function pressHardwareBack() {
  await act(async () => {
    backHandlers.at(-1)?.();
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
function setup(saved: GameSaveV2 | null) {
  const services = makeServices([], saved);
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
  const onExit = jest.fn();
  const Wrapper = makeWrapper(services);
  const { unmount } = await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={levelId} onExit={onExit} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByTestId('game-menu-button');

  return { user, onExit, unmount };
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

/** Holds the next search until the test lets it run; then the real use case runs. */
function holdSearch(context: ReturnType<typeof setup>) {
  const gate = deferred<void>();
  context.generate.mockImplementationOnce(
    async (difficulty: Difficulty, control?: SearchControl) => {
      await gate.promise;
      return context.create(difficulty, control);
    },
  );
  return gate;
}

const shuffling = () => screen.findByTestId('shuffle-layer');

/** The level on screen has been dealt, and the board is free again. */
async function dealt(user: User) {
  await skipDeal(user);
  expect(screen.queryByTestId('shuffle-layer')).toBeNull();
}

describe('New level from the win overlay', () => {
  it('fades, shuffles and deals the same difficulty on the same screen', async () => {
    const saved = completedSave(7, 'medium');
    const context = setup(saved);
    const gate = holdSearch(context);
    const { user, onExit } = await renderScreen(context.services, saved.level.id);

    expectLabel('completion-new-level-button', 'New level');
    await press(user, 'completion-new-level-button');

    expect(screen.queryByTestId('level-completed-overlay')).toBeNull();
    expect(screen.queryByTestId('new-level-confirm-modal')).toBeNull();
    expect(await shuffling()).toBeTruthy();
    await act(async () => gate.resolve());
    await dealt(user);

    expect(context.generate).toHaveBeenCalledTimes(1);
    expect(context.games.saved?.level.id).toBe('gen-medium-1');
    expect(screen.queryByTestId('level-completed-overlay')).toBeNull();
    expect(onExit).not.toHaveBeenCalled();
  });

  it('shows a failed search on the overlay, and New level retries', async () => {
    const saved = completedSave(7, 'easy');
    const context = setup(saved);
    context.generate.mockRejectedValueOnce(generationError());
    const { user } = await renderScreen(context.services, saved.level.id);

    await press(user, 'completion-new-level-button');

    const overlay = await screen.findByTestId('level-completed-overlay');
    expect(within(overlay).getByText(FAILURE)).toBeVisible();
    expect(screen.queryByTestId('shuffle-layer')).toBeNull();
    expect(context.games.saved).toBe(saved);

    await press(user, 'completion-new-level-button');
    await dealt(user);

    expect(context.games.saved?.level.id).toBe('gen-easy-1');
  });
});

describe('New level from the game menu', () => {
  it('asks first: cancel keeps the game, confirm deals a new one', async () => {
    const saved = freshSave(7, 'hard');
    const context = setup(saved);
    const { user } = await renderScreen(context.services, saved.level.id);

    await openMenuNewLevel(user);
    expectLabel('confirm-modal-confirm', 'New level');
    await press(user, 'confirm-modal-cancel');
    expect(context.generate).not.toHaveBeenCalled();
    expect(context.games.saved).toBe(saved);

    await openMenuNewLevel(user);
    await press(user, 'confirm-modal-confirm');

    expect(screen.queryByTestId('new-level-confirm-modal')).toBeNull();
    expect(screen.getByTestId('game-menu-button')).toBeDisabled();
    await dealt(user);
    expect(context.games.saved?.level.id).toBe('gen-hard-1');
  });

  it('reopens the dialog with Try again after a failure', async () => {
    const saved = freshSave(7, 'easy');
    const context = setup(saved);
    context.generate.mockRejectedValueOnce(generationError());
    const { user } = await renderScreen(context.services, saved.level.id);
    await openMenuNewLevel(user);

    await press(user, 'confirm-modal-confirm');

    const modal = await screen.findByTestId('new-level-confirm-modal');
    expect(within(modal).getByText(FAILURE)).toBeVisible();
    expectLabel('confirm-modal-confirm', 'Try again');

    await press(user, 'confirm-modal-confirm');
    await dealt(user);
    expect(context.games.saved?.level.id).toBe('gen-easy-1');
  });

  it('leaves the game playable after Keep playing on a failure', async () => {
    const saved = freshSave(7, 'easy');
    const context = setup(saved);
    context.generate.mockRejectedValueOnce(generationError());
    const { user } = await renderScreen(context.services, saved.level.id);
    await openMenuNewLevel(user);
    await press(user, 'confirm-modal-confirm');
    expect(await screen.findByText(FAILURE)).toBeVisible();

    await press(user, 'confirm-modal-cancel');
    await user.press(screen.getByTestId('draw-pile-button'));

    await waitFor(() =>
      expect(context.games.saved?.state.movesRemaining).toBe(saved.level.moves - 1),
    );
    expect(context.games.saved?.level.id).toBe(saved.level.id);
  });

  it('accepts no action and saves nothing from the old game during the search', async () => {
    const saved = freshSave(7, 'hard');
    const context = setup(saved);
    const gate = holdSearch(context);
    const { user } = await renderScreen(context.services, saved.level.id);
    // Before New level, a background event does flush the game.
    await enterBackground();
    await waitFor(() => expect(context.games.saveCount).toBe(1));

    await openMenuNewLevel(user);
    await press(user, 'confirm-modal-confirm');
    await enterBackground();
    await shuffling();
    await user.press(screen.getByTestId('draw-pile-button', { includeHiddenElements: true }));
    expect(context.games.saveCount).toBe(1);

    await act(async () => gate.resolve());
    await dealt(user);
    expect(context.games.saved?.level.id).toBe('gen-hard-1');
    expect(context.games.saveCount).toBe(2);
  });
});

describe('Back during a New level search', () => {
  async function searchFromMenu() {
    const saved = freshSave(7, 'easy');
    const context = setup(saved);
    const rendered = await renderScreen(context.services, saved.level.id);
    await rendered.user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() =>
      expect(context.games.saved?.state.movesRemaining).toBe(saved.level.moves - 1),
    );
    const inProgress = context.games.saved;
    const gate = holdSearch(context);
    await openMenuNewLevel(rendered.user);
    await press(rendered.user, 'confirm-modal-confirm');
    await waitFor(() => expect(context.generate).toHaveBeenCalled());
    return { saved, inProgress, context, gate, ...rendered };
  }

  async function expectOldBoard(
    searched: Awaited<ReturnType<typeof searchFromMenu>>,
  ): Promise<void> {
    const { user, context, gate, inProgress, saved, onExit } = searched;
    expect(screen.queryByTestId('shuffle-layer')).toBeNull();
    expect(screen.queryByTestId('table-shield')).toBeNull();
    expect(screen.getByText(String(saved.level.moves - 1))).toBeTruthy();
    await act(async () => gate.resolve());
    expect(context.games.saved).toBe(inProgress);
    expect(onExit).not.toHaveBeenCalled();

    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() =>
      expect(context.games.saved?.state.movesRemaining).toBe(saved.level.moves - 2),
    );
    expect(screen.queryByTestId('new-level-confirm-modal')).toBeNull();
  }

  it('returns to the old board with the header button', async () => {
    const searched = await searchFromMenu();

    await press(searched.user, 'game-back-button');

    await expectOldBoard(searched);
  });

  it('returns to the old board with the Android back button', async () => {
    const searched = await searchFromMenu();

    await pressHardwareBack();

    await expectOldBoard(searched);
  });

  it('does nothing once the level is being saved', async () => {
    const saved = freshSave(7, 'easy');
    const context = setup(saved);
    const gate = deferred<void>();
    context.generate.mockImplementationOnce(async (difficulty, control) => {
      control?.onSaving();
      await gate.promise;
      return context.create(difficulty);
    });
    const { user, onExit } = await renderScreen(context.services, saved.level.id);
    await openMenuNewLevel(user);
    await press(user, 'confirm-modal-confirm');
    await waitFor(() => expect(context.generate).toHaveBeenCalled());

    await press(user, 'game-back-button');
    await pressHardwareBack();

    expect(screen.getByTestId('shuffle-layer')).toBeTruthy();
    expect(onExit).not.toHaveBeenCalled();
    await act(async () => gate.resolve());
    await dealt(user);
  });

  it('listens to the Android back button only while searching', async () => {
    const saved = freshSave(7, 'easy');
    const context = setup(saved);
    await renderScreen(context.services, saved.level.id);

    expect(backHandlers).toHaveLength(0);
  });
});

describe('New level and the screen', () => {
  it('cancels the search when the screen unmounts', async () => {
    const saved = completedSave(7, 'easy');
    const context = setup(saved);
    const gate = holdSearch(context);
    const { user, unmount } = await renderScreen(context.services, saved.level.id);
    await press(user, 'completion-new-level-button');
    await waitFor(() => expect(context.generate).toHaveBeenCalled());

    await unmount();
    await act(async () => gate.resolve());

    expect(context.games.saved).toBe(saved);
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
    await skipDeal(user);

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
    expectLabel('out-of-moves-levels-button', 'Home screen');
  });

  it('offers no New level in the menu of a Custom game', async () => {
    const saved = customSave();
    const { services } = setup(saved);
    const { user } = await renderScreen(services, saved.level.id);

    await press(user, 'game-menu-button');

    expect(screen.getByTestId('menu-restart-button')).toBeVisible();
    expect(screen.queryByTestId('menu-new-level-button')).toBeNull();
  });
});
