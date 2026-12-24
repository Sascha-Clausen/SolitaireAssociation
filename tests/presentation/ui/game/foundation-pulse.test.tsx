import { act, renderHook, waitFor } from '@testing-library/react-native';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

type Result = { readonly current: UseGameResult };

const FLOWERS = cardId(categoryCardId('flowers'));
const TULIP = cardId(wordCardId('flowers', 'Tulip'));
const ROSE = cardId(wordCardId('flowers', 'Rose'));
const RED = cardId(wordCardId('colors', 'Red'));

async function renderGame(level: LevelDefinition = createEngineFixture().level) {
  const services = makeServices([level]);
  const hook = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(hook.result.current.board.phase).toBe('ready'));
  return { ...hook, services };
}

async function tapMove(result: Result, card: ReturnType<typeof cardId>, slotIndex: number) {
  const before = result.current.board.state;
  await act(async () => result.current.commands.pressCard(card));
  await act(async () => result.current.commands.pressFoundationSlot(slotIndex));
  await waitFor(() => expect(result.current.board.state).not.toBe(before));
}

async function activateFlowers(result: Result) {
  await tapMove(result, FLOWERS, 0);
}

function pulseKeys(result: Result) {
  return result.current.board.viewModel?.foundationSlots.map((slot) => slot.pulseKey);
}

describe('useGame foundation pulse (docs/game-rules.md §8.2)', () => {
  it('pulses the slot when a tapped word joins an open category', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    expect(result.current.cues.pulse).toBeNull();

    await tapMove(result, TULIP, 0);

    expect(result.current.cues.pulse).toEqual({
      id: expect.any(Number),
      slotIndex: 0,
      fromCount: 0,
    });
    expect(pulseKeys(result)).toEqual([result.current.cues.pulse?.id, null]);
  });

  it('pulses the slot when a dragged word is dropped on it', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);

    await act(async () => {
      result.current.commands.beginDrag(TULIP);
    });
    let drop: string | undefined;
    await act(async () => {
      drop = await result.current.commands.dropCard({ kind: 'foundation', slotIndex: 0 });
    });

    expect(drop).toBe('moved');
    expect(result.current.cues.pulse).toEqual({
      id: expect.any(Number),
      slotIndex: 0,
      fromCount: 0,
    });
  });

  it('gives every new assignment a new pulse id', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);
    const first = result.current.cues.pulse?.id;

    await act(async () => result.current.commands.undo());
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].assignedWordIds).toEqual([]),
    );
    await tapMove(result, TULIP, 0);

    expect(result.current.cues.pulse?.id).toEqual(expect.any(Number));
    expect(result.current.cues.pulse?.id).not.toBe(first);
  });

  it.each(['charge', 'free'] as const)(
    'does not pulse an incorrect association (%s)',
    async (associationCost) => {
      const { result, services } = await renderGame();
      await act(async () => services.options.set({ ...DEFAULT_APP_OPTIONS, associationCost }));
      await activateFlowers(result);

      await act(async () => result.current.commands.pressCard(RED));
      await act(async () => result.current.commands.pressFoundationSlot(0));
      await waitFor(() => expect(result.current.cues.feedback).not.toBeNull());

      expect(result.current.cues.pulse).toBeNull();
      expect(pulseKeys(result)).toEqual([null, null]);
    },
  );

  it('does not pulse the word that completes the category', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);
    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));

    await tapMove(result, ROSE, 0);

    expect(result.current.cues.celebration).not.toBeNull();
    expect(result.current.cues.pulse).toBeNull();
  });

  it('clears the pulse on undo and restart', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);

    await act(async () => result.current.commands.undo());
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].assignedWordIds).toEqual([]),
    );
    expect(result.current.cues.pulse).toBeNull();

    await tapMove(result, TULIP, 0);
    await act(async () => result.current.commands.restart());
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].categoryCardId).toBeNull(),
    );
    expect(result.current.cues.pulse).toBeNull();
  });

  it('clears the pulse on reload', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);

    await act(async () => result.current.commands.reload());
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    expect(result.current.cues.pulse).toBeNull();
  });
});

describe('useGame tableau pulse (docs/game-rules.md §6)', () => {
  /** Empties column 0, then moves Red from column 2 onto it. */
  async function moveRed(result: Result) {
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);
    const before = result.current.board.state;
    await act(async () => result.current.commands.pressCard(RED));
    await act(async () => result.current.commands.pressColumn(0));
    await waitFor(() => expect(result.current.board.state).not.toBe(before));
  }

  it('pulses the cards that landed on the destination column', async () => {
    const { result } = await renderGame();
    expect(result.current.cues.columnPulse).toBeNull();

    await moveRed(result);

    expect(result.current.cues.columnPulse).toEqual({
      id: expect.any(Number),
      columnIndex: 0,
      cardIds: [RED],
    });
    const column = result.current.board.viewModel?.tableauColumns[0];
    expect(column?.pulseKey).toBe(result.current.cues.columnPulse?.id);
    expect(column?.pulseCardIds).toEqual([RED]);
  });

  it('clears the column pulse on undo', async () => {
    const { result } = await renderGame();
    await moveRed(result);
    expect(result.current.cues.columnPulse).not.toBeNull();

    await act(async () => result.current.commands.undo());
    await waitFor(() => expect(result.current.board.state?.tableau[0]).toEqual([]));
    expect(result.current.cues.columnPulse).toBeNull();
  });

  it('pulses the cards of a dragged card dropped on a column', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);

    await act(async () => {
      result.current.commands.beginDrag(RED);
    });
    let drop: string | undefined;
    await act(async () => {
      drop = await result.current.commands.dropCard({ kind: 'tableau', columnIndex: 0 });
    });

    expect(drop).toBe('moved');
    expect(result.current.cues.columnPulse).toEqual({
      id: expect.any(Number),
      columnIndex: 0,
      cardIds: [RED],
    });
  });

  it('clears the column pulse by itself after one pulse', async () => {
    const { result } = await renderGame();
    await moveRed(result);
    expect(result.current.cues.columnPulse).not.toBeNull();

    await waitFor(() => expect(result.current.cues.columnPulse).toBeNull(), { timeout: 2000 });
    expect(result.current.board.viewModel?.tableauColumns[0].pulseKey).toBeNull();
  });

  it('clears the column pulse when a word joins a category', async () => {
    const { result } = await renderGame();
    await moveRed(result);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.cues.columnPulse).toBeNull());
  });
});
