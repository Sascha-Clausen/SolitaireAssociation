import { act, render, renderHook, screen, userEvent, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { withClassicBoard } from '@tests/support/ui/test-services';
import { ServicesProvider } from '@/presentation/services-context';
import { useGame } from '@/presentation/hooks/use-game';
import { GameScreen } from '@/presentation/screens/game-screen';
import { cardId, categoryCardId, createEngineFixture } from '@tests/support/fixtures/engine';
import type { InMemoryGameRepository } from '@tests/support/fakes/in-memory-repositories';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { seedBloomGame } from '@tests/support/fixtures/seed-game';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

let handlers: ((status: AppStateStatus) => void)[];
let remove: jest.Mock;

beforeEach(() => {
  handlers = [];
  remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _event: string,
    handler: (status: AppStateStatus) => void,
  ) => {
    handlers.push(handler);
    return { remove };
  }) as never);
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function emit(status: AppStateStatus) {
  await act(async () => {
    handlers.forEach((handler) => handler(status));
  });
}

async function renderGame() {
  const { level } = createEngineFixture();
  const services = makeServices([level]);
  const games = services.games as InMemoryGameRepository;
  const hook = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(hook.result.current.phase).toBe('ready'));
  return { ...hook, games };
}

describe('QA hardening', () => {
  it('flushes once per rapid background cycle', async () => {
    const { result, games } = await renderGame();
    const before = games.saveCount;

    for (let cycle = 0; cycle < 5; cycle += 1) {
      await emit('background');
      await waitFor(() => expect(result.current.busy).toBe(false));
      await emit('active');
    }

    expect(games.saveCount - before).toBe(5);
  });

  it('survives a background flush failure', async () => {
    const { result, games } = await renderGame();
    const moves = result.current.state?.movesRemaining;
    const before = games.saveCount;
    games.failSave = new Error('disk full');

    await emit('background');
    await waitFor(() => expect(games.saveCount).toBe(before + 1));
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(result.current.phase).toBe('ready');
    expect(result.current.state?.movesRemaining).toBe(moves);
  });

  it('neither saves nor reloads when returning to active', async () => {
    const { games } = await renderGame();
    const saves = games.saveCount;
    const loads = games.loadCount;

    await emit('active');

    expect(games.saveCount).toBe(saves);
    expect(games.loadCount).toBe(loads);
  });

  it('removes the AppState listener on unmount', async () => {
    const { unmount } = await renderGame();

    await unmount();

    expect(remove).toHaveBeenCalled();
  });

  it('resumes a game across a fresh services instance', async () => {
    const storage = new MemoryStorage();
    const { id } = await seedBloomGame(storage);
    const user = userEvent.setup();
    const renderScreen = (services: ReturnType<typeof createAppServices>) =>
      render(
        <TestSafeArea>
          <ServicesProvider services={withClassicBoard(services)}>
            <GameScreen levelId={id} />
          </ServicesProvider>
        </TestSafeArea>,
      );

    const first = await renderScreen(createAppServices({ storage }));
    await screen.findByText('First Bloom');
    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(screen.getByText('79')).toBeTruthy());
    await first.unmount();

    await renderScreen(createAppServices({ storage }));
    await screen.findByText('First Bloom');

    expect(screen.getByText('79')).toBeTruthy();
    expect(screen.getAllByTestId(/^waste-card-/)).toHaveLength(1);
  });

  it('survives rapid taps on one card', async () => {
    const { result } = await renderGame();

    await act(async () => {
      for (let tap = 0; tap < 20; tap += 1) {
        result.current.pressCard(cardId(categoryCardId('flowers')));
      }
    });

    expect(result.current.phase).toBe('ready');
    expect(result.current.selectedCardId).toBeNull();
  });
});
