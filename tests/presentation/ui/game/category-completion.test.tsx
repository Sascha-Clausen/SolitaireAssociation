import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

type Result = { readonly current: UseGameResult };

const FLOWERS = cardId(categoryCardId('flowers'));
const PETS = cardId(categoryCardId('pets'));
const TULIP = cardId(wordCardId('flowers', 'Tulip'));
const ROSE = cardId(wordCardId('flowers', 'Rose'));

afterEach(() => {
  jest.restoreAllMocks();
});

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

/** Activates Flowers in slot 0 and adds Tulip; Rose from the waste pile then completes it. */
async function readyToComplete(result: Result) {
  await tapMove(result, FLOWERS, 0);
  await tapMove(result, TULIP, 0);
  await act(async () => result.current.commands.draw());
  await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
}

function flowersId(level: LevelDefinition) {
  return level.categories.find((category) => category.name === 'Flowers')?.id;
}

function completingSlot(result: Result) {
  return result.current.board.viewModel?.foundationSlots[0].completing ?? null;
}

describe('useGame category completion hold (docs/game-rules.md §8.3)', () => {
  it('holds the completed category in its slot until its animation is done', async () => {
    const { level } = createEngineFixture();
    const { result } = await renderGame(level);
    await readyToComplete(result);

    await tapMove(result, ROSE, 0);

    expect(result.current.board.state?.foundation[0].categoryCardId).toBeNull();
    expect(result.current.cues.completing).toEqual({
      id: expect.any(Number),
      slotIndex: 0,
      categoryId: flowersId(level),
      fromCount: expect.any(Number),
    });
    expect(completingSlot(result)).toEqual({
      key: result.current.cues.completing?.id,
      categoryName: 'Flowers',
      requiredCount: 2,
      countUp: { key: expect.any(Number), from: expect.any(Number), stepMs: 60 },
    });
    expect(result.current.cues.celebration?.categoryName).toBe('Flowers');

    const id = result.current.cues.completing?.id ?? -1;
    await act(async () => result.current.cues.onCompletionDone(id - 1));
    expect(result.current.cues.completing).not.toBeNull();

    await act(async () => result.current.cues.onCompletionDone(id));
    expect(result.current.cues.completing).toBeNull();
    expect(completingSlot(result)).toBeNull();
  });

  it('holds a category completed by a drop', async () => {
    const { result } = await renderGame();
    await readyToComplete(result);

    await act(async () => {
      result.current.commands.beginDrag(ROSE);
    });
    await act(async () => {
      await result.current.commands.dropCard({ kind: 'foundation', slotIndex: 0 });
    });

    expect(result.current.cues.completing?.slotIndex).toBe(0);
  });

  it('holds once when a word stack completes the category', async () => {
    const { level } = createFixture({
      categories: [
        { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
        { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
      ],
      tableau: [
        [categoryCardId('flowers')],
        [wordCardId('flowers', 'Tulip'), wordCardId('flowers', 'Rose')],
        [categoryCardId('pets')],
      ],
      drawPile: [wordCardId('pets', 'Dog'), wordCardId('pets', 'Cat')],
      faceUp: { [wordCardId('flowers', 'Tulip')]: true },
    });
    const { result } = await renderGame(level);
    await tapMove(result, FLOWERS, 0);

    await tapMove(result, TULIP, 0);

    expect(result.current.board.state?.foundation[0].categoryCardId).toBeNull();
    expect(result.current.cues.completing).toEqual({
      id: expect.any(Number),
      slotIndex: 0,
      categoryId: flowersId(level),
      fromCount: expect.any(Number),
    });
  });

  it('holds a category that an activation completes', async () => {
    const { level } = createFixture({
      categories: [
        { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
        { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
      ],
      tableau: [
        [wordCardId('flowers', 'Tulip'), wordCardId('flowers', 'Rose'), categoryCardId('flowers')],
        [categoryCardId('pets')],
      ],
      drawPile: [wordCardId('pets', 'Dog'), wordCardId('pets', 'Cat')],
      faceUp: { [wordCardId('flowers', 'Tulip')]: true, [wordCardId('flowers', 'Rose')]: true },
    });
    const { result } = await renderGame(level);

    await tapMove(result, FLOWERS, 0);

    expect(result.current.board.state?.completedCategoryIds).toEqual([flowersId(level)]);
    expect(result.current.cues.completing).toEqual({
      id: expect.any(Number),
      slotIndex: 0,
      categoryId: flowersId(level),
      fromCount: expect.any(Number),
    });
    expect(result.current.cues.pulse).toBeNull();
  });

  it('holds the last category too, when the word completes the level', async () => {
    const { level } = createFixture({
      categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
      tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
      drawPile: [wordCardId('flowers', 'Rose')],
    });
    const { result } = await renderGame(level);
    await readyToComplete(result);

    await tapMove(result, ROSE, 0);

    expect(result.current.board.viewModel?.isLevelCompleted).toBe(true);
    expect(result.current.cues.celebration?.categoryName).toBe('Flowers');
    expect(result.current.cues.completing).toMatchObject({ slotIndex: 0 });
    expect(result.current.cues.win).toMatchObject({ slotIndex: 0, delayMs: 300 });
  });

  it('ends the hold on the next action, so a new category in the slot shows at once', async () => {
    const { result } = await renderGame();
    await readyToComplete(result);
    await tapMove(result, ROSE, 0);
    expect(result.current.cues.completing).not.toBeNull();

    await tapMove(result, PETS, 0);

    expect(result.current.cues.completing).toBeNull();
    expect(result.current.board.viewModel?.foundationSlots[0].categoryName).toBe('Pets');
  });

  it.each(['undo', 'restart', 'reload'] as const)('ends the hold on %s', async (action) => {
    const { result } = await renderGame();
    await readyToComplete(result);
    await tapMove(result, ROSE, 0);
    expect(result.current.cues.completing).not.toBeNull();

    await act(async () => {
      await result.current.commands[action]();
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    expect(result.current.cues.completing).toBeNull();
  });

  it('ends the hold after 1.5 seconds at the latest', async () => {
    const { result } = await renderGame();
    await readyToComplete(result);
    jest.useFakeTimers();
    try {
      await tapMove(result, ROSE, 0);
      expect(result.current.cues.completing).not.toBeNull();

      await act(async () => {
        jest.advanceTimersByTime(1499);
      });
      expect(result.current.cues.completing).not.toBeNull();

      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(result.current.cues.completing).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
