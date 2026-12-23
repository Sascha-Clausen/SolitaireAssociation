import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useGame, type DropResult } from '@/presentation/hooks/use-game';
import { savedGame } from '@tests/support/fixtures/generation';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

/** Inputs that arrive before React has rendered again: both calls run in one `act`. */
describe('useGame: two inputs in one frame', () => {
  const level = { ...createValidLevel(), id: 'gen-easy-7' };

  async function renderGame() {
    const services = makeServices([level], savedGame(level));
    const { result } = await renderHook(() => useGame(level.id), {
      wrapper: makeWrapper(services),
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));
    return { result };
  }

  it('deselects when the selected card is pressed again', async () => {
    const { result } = await renderGame();

    await act(async () => {
      result.current.commands.pressCard(TEST_CARD_IDS.tulip);
      result.current.commands.pressCard(TEST_CARD_IDS.tulip);
    });

    expect(result.current.board.selectedCardId).toBeNull();
  });

  it('moves the card that was selected a moment ago', async () => {
    const { result } = await renderGame();

    await act(async () => {
      result.current.commands.pressCard(TEST_CARD_IDS.categoryPets);
      result.current.commands.pressFoundationSlot(0);
    });

    expect(result.current.board.state?.foundation[0]?.categoryCardId).toBe(
      TEST_CARD_IDS.categoryPets,
    );
  });

  it('drops a card that was lifted a moment ago', async () => {
    const { result } = await renderGame();
    let dropped: Promise<DropResult> | undefined;

    await act(async () => {
      result.current.commands.beginDrag(TEST_CARD_IDS.categoryPets);
      dropped = result.current.commands.dropCard({ kind: 'foundation', slotIndex: 0 });
    });

    expect(await dropped).toBe('moved');
  });

  it('takes no move as soon as New level has started, nor a second New level', async () => {
    const { result } = await renderGame();
    const before = result.current.board.state;

    await act(async () => {
      expect(result.current.newLevel.begin()).toBe('easy');
      expect(result.current.newLevel.begin()).toBeNull();
      result.current.commands.draw();
    });

    expect(result.current.board.state).toBe(before);
  });

  it('takes moves again once a New level was cancelled', async () => {
    const { result } = await renderGame();
    const movesBefore = result.current.board.state?.movesRemaining ?? 0;

    await act(async () => {
      result.current.newLevel.begin();
      result.current.newLevel.end();
      result.current.commands.draw();
    });

    expect(result.current.newLevel.error).toBeNull();
    expect(result.current.board.state?.movesRemaining).toBe(movesBefore - 1);
  });

  it('takes moves again when the level is loaded again during a New level', async () => {
    const { result } = await renderGame();

    await act(async () => {
      result.current.newLevel.begin();
      result.current.commands.reload();
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));
    const movesBefore = result.current.board.state?.movesRemaining ?? 0;
    await act(async () => {
      result.current.commands.draw();
    });

    expect(result.current.board.state?.movesRemaining).toBe(movesBefore - 1);
  });

  it('clears a New level error on restart', async () => {
    const { result } = await renderGame();

    await act(async () => {
      result.current.newLevel.begin();
      result.current.newLevel.end(new Error('no level'));
    });
    expect(result.current.newLevel.error).not.toBeNull();

    await act(async () => {
      result.current.commands.restart();
    });

    expect(result.current.newLevel.error).toBeNull();
  });
});
