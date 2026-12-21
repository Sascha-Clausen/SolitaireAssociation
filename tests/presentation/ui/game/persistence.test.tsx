import { act, render, renderHook, screen, userEvent, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import type { GameSession } from '@/application/game-session';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GameState } from '@/domain/models/game-state';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import { GameScreen } from '@/presentation/screens/game-screen';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import type { InMemoryGameRepository } from '@tests/support/fakes/in-memory-repositories';
import { seedBloomGame } from '@tests/support/fixtures/seed-game';
import { BLUE, COLORS, STUCK_SPEC } from '@tests/support/fixtures/stuck';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import {
  cardId,
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper, withClassicBoard } from '@tests/support/ui/test-services';

const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');

const PERSISTENCE_SPEC: LevelSpec = {
  id: 'level-persistence',
  name: 'Persistence Level',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[TULIP], [DOG]],
  drawPile: [categoryCardId('flowers'), categoryCardId('pets'), CAT, ROSE],
};

type GameResult = { readonly current: UseGameResult };
type AppStateHandler = (state: AppStateStatus) => void;

function currentState(result: GameResult): GameState {
  const state = result.current.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function settle(result: GameResult, run: () => void) {
  await act(async () => {
    run();
  });
  await waitFor(() => expect(result.current.busy).toBe(false));
}

async function renderPersistenceGame(wrapSession?: (session: GameSession) => GameSession) {
  const level = createLevelFromSpec(PERSISTENCE_SPEC);
  const services = makeServices([level], null, wrapSession);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.phase).toBe('ready'));
  return { ...rendered, games: services.games as InMemoryGameRepository };
}

describe('useGame autosave', () => {
  it('applied action saves', async () => {
    const { result, games } = await renderPersistenceGame();
    const before = games.saveCount;

    await settle(result, () => result.current.draw());

    expect(currentState(result).wastePile).toEqual([ROSE]);
    expect(games.saveCount).toBe(before + 1);
  });

  it('rejected action does not save', async () => {
    const { result, games } = await renderPersistenceGame();
    const before = games.saveCount;
    const movesBefore = currentState(result).movesRemaining;

    // Recycling while the draw pile still has cards is rejected by the engine.
    await settle(result, () => result.current.recycle());

    expect(currentState(result).movesRemaining).toBe(movesBefore);
    expect(games.saveCount).toBe(before);
  });
});

describe('useGame AppState flush', () => {
  let remove: jest.Mock;
  let addListener: jest.SpyInstance;
  let handlers: AppStateHandler[];

  beforeEach(() => {
    remove = jest.fn();
    handlers = [];
    addListener = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      handlers.push(handler as AppStateHandler);
      return { remove };
    });
  });

  afterEach(() => {
    addListener.mockRestore();
  });

  function latestHandler(): AppStateHandler {
    const handler = handlers[handlers.length - 1];
    if (!handler) {
      throw new Error('Expected an AppState change listener.');
    }
    return handler;
  }

  function withFlushSpy(flush: jest.Mock) {
    return (session: GameSession): GameSession => ({
      ...session,
      flush: () => {
        flush();
        return session.flush();
      },
    });
  }

  it('background flushes', async () => {
    const flush = jest.fn();
    await renderPersistenceGame(withFlushSpy(flush));

    expect(addListener).toHaveBeenCalledWith('change', expect.any(Function));
    await act(async () => {
      latestHandler()('background');
    });

    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('inactive flushes', async () => {
    const flush = jest.fn();
    await renderPersistenceGame(withFlushSpy(flush));

    await act(async () => {
      latestHandler()('inactive');
    });

    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('removes the listener on unmount', async () => {
    const { unmount } = await renderPersistenceGame();

    await act(async () => {
      unmount();
    });

    expect(remove).toHaveBeenCalled();
  });

  it('active state does not flush', async () => {
    const flush = jest.fn();
    await renderPersistenceGame(withFlushSpy(flush));

    await act(async () => {
      latestHandler()('active');
    });

    expect(flush).not.toHaveBeenCalled();
  });

  it('does not flush while a dispatch is in flight', async () => {
    const flush = jest.fn();
    let releaseDispatch: () => void = () => undefined;
    const wrap = (session: GameSession): GameSession => ({
      ...withFlushSpy(flush)(session),
      dispatch: async (action) => {
        await new Promise<void>((resolve) => {
          releaseDispatch = resolve;
        });
        return session.dispatch(action);
      },
    });
    const { result } = await renderPersistenceGame(wrap);

    await act(async () => {
      result.current.draw();
    });
    expect(result.current.busy).toBe(true);

    await act(async () => {
      latestHandler()('background');
    });
    expect(flush).not.toHaveBeenCalled();

    await act(async () => {
      releaseDispatch();
    });
    await waitFor(() => expect(result.current.busy).toBe(false));
  });

  it('does not dispatch while a flush is in flight', async () => {
    let releaseFlush: () => void = () => undefined;
    const dispatch = jest.fn();
    const wrap = (session: GameSession): GameSession => ({
      ...session,
      dispatch: (action) => {
        dispatch(action);
        return session.dispatch(action);
      },
      flush: async (): Promise<GameSessionActionResult> => {
        await new Promise<void>((resolve) => {
          releaseFlush = resolve;
        });
        return session.flush();
      },
    });
    const { result } = await renderPersistenceGame(wrap);

    await act(async () => {
      latestHandler()('background');
    });
    expect(result.current.busy).toBe(true);

    await act(async () => {
      result.current.draw();
    });
    expect(dispatch).not.toHaveBeenCalled();

    await act(async () => {
      releaseFlush();
    });
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(currentState(result).wastePile).toEqual([]);
  });

  it('a failed flush does not break the game', async () => {
    const wrap = (session: GameSession): GameSession => ({
      ...session,
      flush: () => Promise.reject(new Error('disk full')),
    });
    const { result } = await renderPersistenceGame(wrap);

    await act(async () => {
      latestHandler()('background');
    });
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(result.current.phase).toBe('ready');
    await settle(result, () => result.current.draw());
    expect(currentState(result).wastePile).toEqual([ROSE]);
  });
});

describe('GameScreen resume', () => {
  it('resume after remount', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { id } = await seedBloomGame(storage);
    const services = withClassicBoard(
      createAppServices({
        storage,
        logger: { warn: () => undefined },
      }),
    );
    const tree = (
      <TestSafeArea>
        <ServicesProvider services={services}>
          <GameScreen levelId={id} />
        </ServicesProvider>
      </TestSafeArea>
    );

    const first = await render(tree);
    await screen.findByTestId('draw-pile-button');
    expect(screen.getByText('80')).toBeTruthy();
    expect(screen.queryAllByTestId(/^waste-card-/)).toHaveLength(0);

    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(screen.getByText('79')).toBeTruthy());
    const wasteCards = screen.getAllByTestId(/^waste-card-/).map((node) => node.props.testID);
    expect(wasteCards).toHaveLength(1);

    await act(async () => {
      first.unmount();
    });

    await render(tree);
    await screen.findByTestId('draw-pile-button');

    expect(screen.getByText('79')).toBeTruthy();
    expect(screen.getAllByTestId(/^waste-card-/).map((node) => node.props.testID)).toEqual(
      wasteCards,
    );
  });
});

describe('useGame Send back autosave', () => {
  it('saves the saved words, which a remount shows again on the drawn card', async () => {
    const level = createLevelFromSpec(STUCK_SPEC);
    const services = makeServices([level]);
    const wrapper = makeWrapper(services);
    const first = await renderHook(() => useGame(level.id), { wrapper });
    await waitFor(() => expect(first.result.current.phase).toBe('ready'));
    await settle(first.result, () => first.result.current.pressCard(cardId(COLORS)));
    await settle(first.result, () => first.result.current.pressFoundationSlot(0));

    await settle(first.result, () => first.result.current.toggleSendBack());
    await settle(first.result, () => first.result.current.pressFoundationSlot(0));

    const games = services.games as InMemoryGameRepository;
    await waitFor(async () =>
      expect((await games.load())?.state.savedWordIds).toEqual({ [COLORS]: [BLUE] }),
    );
    await first.unmount();

    const second = await renderHook(() => useGame(level.id), { wrapper });
    await waitFor(() => expect(second.result.current.phase).toBe('ready'));
    for (let draw = 0; draw < 4; draw += 1) {
      await settle(second.result, () => second.result.current.draw());
    }

    expect(second.result.current.viewModel?.wastePile.cards.at(-1)).toMatchObject({
      id: COLORS,
      wordCount: { current: 1, total: 2 },
      stackMark: true,
    });
  });
});
