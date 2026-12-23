import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { useGame } from '@/presentation/hooks/use-game';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

/** A ready game whose saves from now on never finish. */
async function renderGameWithHangingSave() {
  const level = createValidLevel();
  const services = makeServices([level]);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.board.phase).toBe('ready'));
  services.games.save = jest.fn(() => new Promise<void>(() => undefined));
  return { ...rendered, moves: rendered.result.current.board.state?.movesRemaining ?? 0 };
}

describe('useGame with a save that never finishes', () => {
  let handlers: ((state: AppStateStatus) => void)[];
  let addListener: jest.SpyInstance;

  beforeEach(() => {
    handlers = [];
    addListener = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      handlers.push(handler as (state: AppStateStatus) => void);
      return { remove: jest.fn() };
    });
  });

  afterEach(() => {
    addListener.mockRestore();
  });

  it('shows a move at once', async () => {
    const { result, moves } = await renderGameWithHangingSave();

    await act(async () => result.current.commands.draw());

    expect(result.current.board.state?.movesRemaining).toBe(moves - 1);
    expect(result.current.newLevel.pending).toBe(false);
  });

  it('counts two quick moves', async () => {
    const { result, moves } = await renderGameWithHangingSave();

    await act(async () => {
      result.current.commands.draw();
      result.current.commands.draw();
    });

    expect(result.current.board.state?.movesRemaining).toBe(moves - 2);
  });

  it('stays playable after the app goes to the background', async () => {
    const { result, moves } = await renderGameWithHangingSave();

    await act(async () => handlers.at(-1)?.('background'));
    expect(result.current.newLevel.pending).toBe(false);
    await act(async () => result.current.commands.draw());

    expect(result.current.board.state?.movesRemaining).toBe(moves - 1);
  });
});
