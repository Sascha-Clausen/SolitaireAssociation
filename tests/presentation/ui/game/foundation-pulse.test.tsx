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
  await waitFor(() => expect(hook.result.current.phase).toBe('ready'));
  return { ...hook, services };
}

async function tapMove(result: Result, card: ReturnType<typeof cardId>, slotIndex: number) {
  const before = result.current.state;
  await act(async () => result.current.pressCard(card));
  await act(async () => result.current.pressFoundationSlot(slotIndex));
  await waitFor(() => expect(result.current.state).not.toBe(before));
}

async function activateFlowers(result: Result) {
  await tapMove(result, FLOWERS, 0);
}

function pulseKeys(result: Result) {
  return result.current.viewModel?.foundationSlots.map((slot) => slot.pulseKey);
}

describe('useGame foundation pulse (docs/game-rules.md §8.2)', () => {
  it('pulses the slot when a tapped word joins an open category', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    expect(result.current.pulse).toBeNull();

    await tapMove(result, TULIP, 0);

    expect(result.current.pulse).toEqual({ id: expect.any(Number), slotIndex: 0 });
    expect(pulseKeys(result)).toEqual([result.current.pulse?.id, null]);
  });

  it('pulses the slot when a dragged word is dropped on it', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);

    await act(async () => {
      result.current.beginDrag(TULIP);
    });
    let drop: string | undefined;
    await act(async () => {
      drop = await result.current.dropCard({ kind: 'foundation', slotIndex: 0 });
    });

    expect(drop).toBe('moved');
    expect(result.current.pulse).toEqual({ id: expect.any(Number), slotIndex: 0 });
  });

  it('gives every new assignment a new pulse id', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);
    const first = result.current.pulse?.id;

    await act(async () => result.current.undo());
    await waitFor(() => expect(result.current.state?.foundation[0].assignedWordIds).toEqual([]));
    await tapMove(result, TULIP, 0);

    expect(result.current.pulse?.id).toEqual(expect.any(Number));
    expect(result.current.pulse?.id).not.toBe(first);
  });

  it.each(['charge', 'free'] as const)(
    'does not pulse an incorrect association (%s)',
    async (associationCost) => {
      const { result, services } = await renderGame();
      await act(async () => services.options.set({ ...DEFAULT_APP_OPTIONS, associationCost }));
      await activateFlowers(result);

      await act(async () => result.current.pressCard(RED));
      await act(async () => result.current.pressFoundationSlot(0));
      await waitFor(() => expect(result.current.feedback).not.toBeNull());

      expect(result.current.pulse).toBeNull();
      expect(pulseKeys(result)).toEqual([null, null]);
    },
  );

  it('does not pulse the word that completes the category', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);
    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.state?.wastePile).toHaveLength(1));

    await tapMove(result, ROSE, 0);

    expect(result.current.celebration).not.toBeNull();
    expect(result.current.pulse).toBeNull();
  });

  it('clears the pulse on undo and restart', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);

    await act(async () => result.current.undo());
    await waitFor(() => expect(result.current.state?.foundation[0].assignedWordIds).toEqual([]));
    expect(result.current.pulse).toBeNull();

    await tapMove(result, TULIP, 0);
    await act(async () => result.current.restart());
    await waitFor(() => expect(result.current.state?.foundation[0].categoryCardId).toBeNull());
    expect(result.current.pulse).toBeNull();
  });

  it('clears the pulse on reload', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);

    await act(async () => result.current.reload());
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    expect(result.current.pulse).toBeNull();
  });
});

describe('useGame tableau pulse (docs/game-rules.md §6)', () => {
  /** Empties column 0, then moves Red from column 2 onto it. */
  async function moveRed(result: Result) {
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);
    const before = result.current.state;
    await act(async () => result.current.pressCard(RED));
    await act(async () => result.current.pressColumn(0));
    await waitFor(() => expect(result.current.state).not.toBe(before));
  }

  it('pulses the cards that landed on the destination column', async () => {
    const { result } = await renderGame();
    expect(result.current.columnPulse).toBeNull();

    await moveRed(result);

    expect(result.current.columnPulse).toEqual({
      id: expect.any(Number),
      columnIndex: 0,
      cardIds: [RED],
    });
    const column = result.current.viewModel?.tableauColumns[0];
    expect(column?.pulseKey).toBe(result.current.columnPulse?.id);
    expect(column?.pulseCardIds).toEqual([RED]);
  });

  it('clears the column pulse on undo', async () => {
    const { result } = await renderGame();
    await moveRed(result);
    expect(result.current.columnPulse).not.toBeNull();

    await act(async () => result.current.undo());
    await waitFor(() => expect(result.current.state?.tableau[0]).toEqual([]));
    expect(result.current.columnPulse).toBeNull();
  });

  it('pulses the cards of a dragged card dropped on a column', async () => {
    const { result } = await renderGame();
    await activateFlowers(result);
    await tapMove(result, TULIP, 0);

    await act(async () => {
      result.current.beginDrag(RED);
    });
    let drop: string | undefined;
    await act(async () => {
      drop = await result.current.dropCard({ kind: 'tableau', columnIndex: 0 });
    });

    expect(drop).toBe('moved');
    expect(result.current.columnPulse).toEqual({
      id: expect.any(Number),
      columnIndex: 0,
      cardIds: [RED],
    });
  });

  it('clears the column pulse by itself after one pulse', async () => {
    const { result } = await renderGame();
    await moveRed(result);
    expect(result.current.columnPulse).not.toBeNull();

    await waitFor(() => expect(result.current.columnPulse).toBeNull(), { timeout: 2000 });
    expect(result.current.viewModel?.tableauColumns[0].pulseKey).toBeNull();
  });

  it('clears the column pulse when a word joins a category', async () => {
    const { result } = await renderGame();
    await moveRed(result);

    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.columnPulse).toBeNull());
  });
});
