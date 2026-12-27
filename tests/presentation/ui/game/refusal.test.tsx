import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { useGame } from '@/presentation/hooks/use-game';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { COLORS, RED as LOCK_RED, TOP_LOCK_SPEC } from '@tests/support/fixtures/locks';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const FLOWERS = cardId(categoryCardId('flowers'));
const PETS = cardId(categoryCardId('pets'));
const TULIP = cardId(wordCardId('flowers', 'Tulip'));
const RED = cardId(wordCardId('colors', 'Red'));
/** `TOP_LOCK_SPEC`: the Colors card on top of column 3 is locked; Cat and Rose are its keys. */
const LOCK = cardId(COLORS);
const DOG_STACK = cardId(LOCK_RED);

afterEach(() => {
  jest.useRealTimers();
});

async function renderGame(level: LevelDefinition = createEngineFixture().level) {
  const services = makeServices([level]);
  const hook = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(hook.result.current.board.phase).toBe('ready'));
  return hook;
}

type Game = Awaited<ReturnType<typeof renderGame>>['result'];

/** Flowers goes into slot 0, so Red is a wrong word there. */
async function activateFlowers(result: Game) {
  await act(async () => result.current.commands.pressCard(FLOWERS));
  await act(async () => result.current.commands.pressFoundationSlot(0));
}

async function drag(result: Game, card: typeof RED, slotIndex: number) {
  await act(async () => {
    result.current.commands.beginDrag(card);
  });
  await act(async () => {
    await result.current.commands.dropCard({ kind: 'foundation', slotIndex });
  });
}

describe('a refused move (docs/game-rules.md §13)', () => {
  it('shakes a tapped wrong word and flashes the slot', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);

    await act(async () => result.current.commands.pressCard(RED));
    await act(async () => result.current.commands.pressFoundationSlot(0));

    expect(result.current.cues.refusal).toMatchObject({
      cardIds: [RED],
      lockCardId: null,
      slotIndex: 0,
    });
  });

  it('only flashes the slot for a dragged wrong word', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);

    await drag(result, RED, 0);

    expect(result.current.cues.refusal).toMatchObject({ cardIds: [], slotIndex: 0 });
  });

  it('shakes a tapped illegal move', async () => {
    const { result } = await renderGame();

    // Pets tops column 1, so nothing can be placed on it.
    await act(async () => result.current.commands.pressCard(RED));
    await act(async () => result.current.commands.pressCard(PETS));

    expect(result.current.cues.refusal).toMatchObject({ cardIds: [RED], slotIndex: null });
  });

  it('rattles the lock of a move onto a locked card', async () => {
    const { result } = await renderGame(createFixture(TOP_LOCK_SPEC).level);

    await act(async () => result.current.commands.pressCard(DOG_STACK));
    await act(async () => result.current.commands.pressColumn(3));

    expect(result.current.cues.refusal).toMatchObject({ cardIds: [DOG_STACK], lockCardId: LOCK });
  });

  it('shakes nothing for a dragged illegal move, but still rattles its lock', async () => {
    const { result } = await renderGame(createFixture(TOP_LOCK_SPEC).level);

    await act(async () => {
      result.current.commands.beginDrag(DOG_STACK);
    });
    await act(async () => {
      await result.current.commands.dropCard({ kind: 'tableau', columnIndex: 3 });
    });

    expect(result.current.cues.refusal).toMatchObject({ cardIds: [], lockCardId: LOCK });
  });

  it('rattles the lock of a tapped locked card, and forgets it after a moment', async () => {
    const { result } = await renderGame(createFixture(TOP_LOCK_SPEC).level);
    jest.useFakeTimers();

    await act(async () => result.current.commands.pressCard(LOCK));

    expect(result.current.cues.refusal).toMatchObject({ cardIds: [], lockCardId: LOCK });
    await act(async () => jest.advanceTimersByTime(500));
    expect(result.current.cues.refusal).toBeNull();
  });

  it('refuses nothing for a move that is applied', async () => {
    const { result } = await renderGame();

    await activateFlowers(result);
    await act(async () => result.current.commands.pressCard(TULIP));
    await act(async () => result.current.commands.pressFoundationSlot(0));

    expect(result.current.cues.refusal).toBeNull();
  });
});
