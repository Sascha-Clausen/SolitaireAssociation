import { act, render, renderHook, screen, userEvent, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import type { GameSession } from '@/application/game-session';
import type { GameState } from '@/domain/models/game-state';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import { GameScreen } from '@/presentation/screens/game-screen';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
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
import { makeServices, makeWrapper, withTestPlayerSettings } from '@tests/support/ui/test-services';

const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');

const PERSISTENCE_SPEC: LevelSpec = {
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
  const state = result.current.board.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function settle(result: GameResult, run: () => void) {
  await act(async () => {
    run();
  });
  await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
}

async function renderPersistenceGame(wrapSession?: (session: GameSession) => GameSession) {
  const level = createLevelFromSpec(PERSISTENCE_SPEC);
  const services = makeServices([level], null, wrapSession);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.board.phase).toBe('ready'));
  return { ...rendered, games: services.stored.game };
}

describe('useGame autosave', () => {
  it('applied action saves', async () => {
    const { result, games } = await renderPersistenceGame();
    const before = games.writeCount;

    await settle(result, () => result.current.commands.draw());

    expect(currentState(result).wastePile).toEqual([ROSE]);
    expect(games.writeCount).toBe(before + 1);
  });

  it('rejected action does not save', async () => {
    const { result, games } = await renderPersistenceGame();
    const before = games.writeCount;
    const movesBefore = currentState(result).movesRemaining;

    // Recycling while the draw pile still has cards is rejected by the engine.
    await settle(result, () => result.current.commands.recycle());

    expect(currentState(result).movesRemaining).toBe(movesBefore);
    expect(games.writeCount).toBe(before);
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

  it('a failed flush does not break the game', async () => {
    const wrap = (session: GameSession): GameSession => ({
      ...session,
      flush: () => Promise.reject(new Error('disk full')),
    });
    const { result } = await renderPersistenceGame(wrap);

    await act(async () => {
      latestHandler()('background');
    });
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expect(result.current.board.phase).toBe('ready');
    await settle(result, () => result.current.commands.draw());
    expect(currentState(result).wastePile).toEqual([ROSE]);
  });
});

describe('GameScreen resume', () => {
  it('resume after remount', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { id } = await seedBloomGame(storage);
    const services = withTestPlayerSettings(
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
    await waitFor(() => expect(first.result.current.board.phase).toBe('ready'));
    await settle(first.result, () => first.result.current.commands.pressCard(cardId(COLORS)));
    await settle(first.result, () => first.result.current.commands.pressFoundationSlot(0));

    await settle(first.result, () => first.result.current.commands.toggleSendBack());
    await settle(first.result, () => first.result.current.commands.pressFoundationSlot(0));

    const games = services.stored.game;
    await waitFor(() => expect(games.saved?.state.savedWordIds).toEqual({ [COLORS]: [BLUE] }));
    await first.unmount();

    const second = await renderHook(() => useGame(level.id), { wrapper });
    await waitFor(() => expect(second.result.current.board.phase).toBe('ready'));
    for (let draw = 0; draw < 4; draw += 1) {
      await settle(second.result, () => second.result.current.commands.draw());
    }

    expect(second.result.current.board.viewModel?.wastePile.cards.at(-1)).toMatchObject({
      id: COLORS,
      wordCount: { current: 1, total: 2 },
      stackMark: true,
    });
  });
});
