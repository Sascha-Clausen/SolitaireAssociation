import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import { cardId, createEngineFixture, wordCardId } from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

type Result = { readonly current: UseGameResult };

const ROSE = cardId(wordCardId('flowers', 'Rose'));

async function renderGame() {
  const { level } = createEngineFixture();
  const services = makeServices([level]);
  const { result } = await renderHook(() => useGame(level.id), {
    wrapper: makeWrapper(services),
  });
  await waitFor(() => expect(result.current.board.phase).toBe('ready'));
  return result;
}

const run = (result: Result, command: (commands: UseGameResult['commands']) => void) =>
  act(async () => command(result.current.commands));

describe('useGame drawn card (docs/game-rules.md §7.1)', () => {
  it('names the card a draw put on the waste pile', async () => {
    const result = await renderGame();
    expect(result.current.cues.drawnCardId).toBeNull();

    await run(result, (commands) => commands.draw());

    expect(result.current.board.state?.wastePile).toEqual([ROSE]);
    expect(result.current.cues.drawnCardId).toBe(ROSE);
  });

  it('names none after an undo, a recycle or an undone recycle', async () => {
    const result = await renderGame();
    await run(result, (commands) => commands.draw());
    await run(result, (commands) => commands.undo());
    expect(result.current.cues.drawnCardId).toBeNull();

    while (result.current.board.viewModel?.drawPile.canDraw) {
      await run(result, (commands) => commands.draw());
    }
    await run(result, (commands) => commands.recycle());
    expect(result.current.board.state?.wastePile).toEqual([]);
    expect(result.current.cues.drawnCardId).toBeNull();

    await run(result, (commands) => commands.undo());
    expect(result.current.board.state?.wastePile).not.toEqual([]);
    expect(result.current.cues.drawnCardId).toBeNull();
  });

  it('forgets the card soon, so a rebuilt board does not turn it again', async () => {
    const result = await renderGame();
    jest.useFakeTimers();
    try {
      await run(result, (commands) => commands.draw());
      expect(result.current.cues.drawnCardId).toBe(ROSE);

      await act(async () => {
        jest.advanceTimersByTime(600);
      });

      expect(result.current.cues.drawnCardId).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
