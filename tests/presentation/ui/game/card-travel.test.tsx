import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useGame } from '@/presentation/hooks/use-game';
import type { BoardRects } from '@/presentation/components/card-rects';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { fakeBoardRects } from '@tests/support/ui/board-rects';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const FLOWERS = cardId(categoryCardId('flowers'));
const TULIP = cardId(wordCardId('flowers', 'Tulip'));

afterEach(() => {
  jest.useRealTimers();
});

async function renderGame(rects: BoardRects | undefined = fakeBoardRects()) {
  const { level } = createEngineFixture();
  const services = makeServices([level]);
  const hook = await renderHook(() => useGame(level.id, rects), {
    wrapper: makeWrapper(services),
  });
  await waitFor(() => expect(hook.result.current.board.phase).toBe('ready'));
  return { ...hook, services };
}

type Game = Awaited<ReturnType<typeof renderGame>>['result'];

async function activate(result: Game) {
  await act(async () => result.current.commands.pressCard(FLOWERS));
  await act(async () => result.current.commands.pressFoundationSlot(0));
}

describe('flights of a game (docs/game-rules.md §13)', () => {
  it('flies a tapped card while the state has already changed', async () => {
    const { result } = await renderGame();

    await activate(result);

    expect(result.current.board.state?.foundation[0].categoryCardId).toBe(FLOWERS);
    expect(result.current.cues.travels).toEqual([
      expect.objectContaining({ cardIds: [FLOWERS], hidesSlot: 0 }),
    ]);
    const id = result.current.cues.travels[0].id;
    await act(async () => result.current.cues.onTravelDone(id));
    expect(result.current.cues.travels).toEqual([]);
  });

  it('flies an undone move back', async () => {
    const { result } = await renderGame();
    await activate(result);

    await act(async () => result.current.commands.undo());

    expect(result.current.cues.travels).toEqual([
      expect.objectContaining({ from: { kind: 'slot', slotIndex: 0 } }),
    ]);
  });

  it('flies nothing for a dropped card', async () => {
    const { result } = await renderGame();

    await act(async () => {
      result.current.commands.beginDrag(FLOWERS);
    });
    await act(async () => {
      await result.current.commands.dropCard({ kind: 'foundation', slotIndex: 0 });
    });

    expect(result.current.board.state?.foundation[0].categoryCardId).toBe(FLOWERS);
    expect(result.current.cues.travels).toEqual([]);
  });

  it('flies nothing without positions, and nothing from an unmeasured place', async () => {
    const { result } = await renderGame(fakeBoardRects(() => true));

    await activate(result);

    expect(result.current.cues.travels).toEqual([]);
  });

  it('ends a flight at once with a selection, a drag and the next action', async () => {
    const { result } = await renderGame();
    await activate(result);
    await act(async () => result.current.commands.pressCard(TULIP));
    expect(result.current.cues.travels).toEqual([]);

    await act(async () => result.current.commands.pressFoundationSlot(0));
    expect(result.current.cues.travels).toHaveLength(1);
    await act(async () => {
      result.current.commands.beginDrag(cardId(categoryCardId('pets')));
    });
    expect(result.current.cues.travels).toEqual([]);

    await act(async () => result.current.commands.cancelDrag());
    await act(async () => result.current.commands.pressCard(cardId(categoryCardId('pets'))));
    await act(async () => result.current.commands.pressFoundationSlot(1));
    expect(result.current.cues.travels).toHaveLength(1);
    await act(async () => result.current.commands.draw());
    expect(result.current.cues.travels).toEqual([]);
  });

  it('ends a flight that never reports back', async () => {
    const { result } = await renderGame();
    jest.useFakeTimers();
    await activate(result);
    expect(result.current.cues.travels).toHaveLength(1);

    await act(async () => jest.advanceTimersByTime(1000));

    expect(result.current.cues.travels).toEqual([]);
  });
});

describe('recycle and draw flights', () => {
  const PILE = { kind: 'drawPile' } as const;

  it('keeps an emptied draw pile waiting until the first recycled card lands', async () => {
    const { result } = await renderGame();
    await act(async () => result.current.commands.draw());
    expect(result.current.cues.travels).toEqual([]);

    await act(async () => result.current.commands.recycle());

    expect(result.current.cues.travels).toEqual([expect.objectContaining({ to: PILE })]);
    expect(result.current.cues.pileWaiting).toBe(true);
    const id = result.current.cues.travels[0].id;
    await act(async () => result.current.cues.onTravelDone(id));
    expect(result.current.cues.pileWaiting).toBe(false);
  });

  it('flies an undone draw back to the pile, and an undone recycle back to the waste', async () => {
    const { result } = await renderGame();
    await act(async () => result.current.commands.draw());
    await act(async () => result.current.commands.undo());
    expect(result.current.cues.travels).toEqual([
      expect.objectContaining({ to: PILE, turn: 'toBack' }),
    ]);

    await act(async () => result.current.commands.draw());
    await act(async () => result.current.commands.recycle());
    await act(async () => result.current.commands.undo());
    expect(result.current.cues.travels).toEqual([
      expect.objectContaining({ from: PILE, turn: 'toFace' }),
    ]);
  });
});

describe('a placed category (docs/game-rules.md §8.1)', () => {
  it('settles and counts up once the card has landed', async () => {
    const { result } = await renderGame();

    await activate(result);

    const slot = result.current.board.viewModel?.foundationSlots[0];
    const id = result.current.cues.activation?.id;
    expect(slot?.settle).toEqual({ key: id, delayMs: 200 });
    expect(slot?.countUp).toEqual({ key: id, from: 0, delayMs: 200 });
  });

  it('forgets the placement after a moment, so a rebuilt board shows the card at rest', async () => {
    const { result } = await renderGame();
    jest.useFakeTimers();
    await activate(result);

    await act(async () => jest.advanceTimersByTime(1500));

    expect(result.current.cues.activation).toBeNull();
  });

  it('forgets a joined word after a moment, so a rebuilt board does not count it again', async () => {
    const { result } = await renderGame();
    jest.useFakeTimers();
    await activate(result);
    await act(async () => result.current.commands.pressCard(TULIP));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    expect(result.current.cues.pulse).not.toBeNull();

    await act(async () => jest.advanceTimersByTime(1500));

    expect(result.current.board.viewModel?.foundationSlots[0].countUp).toBeUndefined();
  });

  it('keeps the count of a joining word until the word lands', async () => {
    const { result } = await renderGame();
    await activate(result);

    await act(async () => result.current.commands.pressCard(TULIP));
    await act(async () => result.current.commands.pressFoundationSlot(0));

    expect(result.current.board.viewModel?.foundationSlots[0].countUp).toMatchObject({
      from: 0,
      delayMs: 200,
    });
  });
});
