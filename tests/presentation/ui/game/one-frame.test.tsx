import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { CreateGeneratedGameResult } from '@/application/use-cases/create-generated-game';
import { useGame, type DropResult } from '@/presentation/hooks/use-game';
import { savedGame } from '@tests/support/fixtures/generation';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

/** Inputs that arrive before React has rendered again: both calls run in one `act`. */
describe('useGame: two inputs in one frame', () => {
  const level = { ...createValidLevel(), id: 'gen-easy-7' };

  async function renderGame() {
    const search = {
      resolve: (_value: CreateGeneratedGameResult) => undefined as void,
      reject: (_cause: Error) => undefined as void,
    };
    const services = makeServices([level], savedGame(level));
    services.createGeneratedGame = () =>
      new Promise<CreateGeneratedGameResult>((resolve, reject) => {
        search.resolve = resolve;
        search.reject = reject;
      });
    const { result } = await renderHook(() => useGame(level.id), {
      wrapper: makeWrapper(services),
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));
    return { result, search };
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

  it('takes no move as soon as New level has started', async () => {
    const { result } = await renderGame();
    const before = result.current.board.state;

    await act(async () => {
      void result.current.newLevel.create();
      result.current.commands.draw();
    });

    expect(result.current.board.state).toBe(before);
  });

  it('drops a New level search when the level is loaded again', async () => {
    const { result, search } = await renderGame();
    let created: Promise<string | null> | undefined;

    await act(async () => {
      created = result.current.newLevel.create();
    });
    await act(async () => {
      result.current.commands.reload();
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));
    await act(async () => {
      search.resolve({ levelId: 'gen-easy-8' } as CreateGeneratedGameResult);
    });

    expect(await created).toBeNull();
    expect(result.current.newLevel.pending).toBe(false);
    const movesBefore = result.current.board.state?.movesRemaining ?? 0;
    await act(async () => {
      result.current.commands.draw();
    });
    expect(result.current.board.state?.movesRemaining).toBe(movesBefore - 1);
  });

  it('clears a New level error on restart', async () => {
    const { result, search } = await renderGame();

    await act(async () => {
      void result.current.newLevel.create();
    });
    await act(async () => {
      search.reject(new Error('no level'));
    });
    expect(result.current.newLevel.error).not.toBeNull();

    await act(async () => {
      void result.current.commands.restart();
    });

    expect(result.current.newLevel.error).toBeNull();
  });
});
