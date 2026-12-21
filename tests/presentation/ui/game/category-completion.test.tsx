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
  await waitFor(() => expect(hook.result.current.phase).toBe('ready'));
  return { ...hook, services };
}

async function tapMove(result: Result, card: ReturnType<typeof cardId>, slotIndex: number) {
  const before = result.current.state;
  await act(async () => result.current.pressCard(card));
  await act(async () => result.current.pressFoundationSlot(slotIndex));
  await waitFor(() => expect(result.current.state).not.toBe(before));
}

/** Activates Flowers in slot 0 and adds Tulip; Rose from the waste pile then completes it. */
async function readyToComplete(result: Result) {
  await tapMove(result, FLOWERS, 0);
  await tapMove(result, TULIP, 0);
  await act(async () => result.current.draw());
  await waitFor(() => expect(result.current.state?.wastePile).toHaveLength(1));
}

function flowersId(level: LevelDefinition) {
  return level.categories.find((category) => category.name === 'Flowers')?.id;
}

function completingSlot(result: Result) {
  return result.current.viewModel?.foundationSlots[0].completing ?? null;
}

describe('useGame category completion hold (docs/game-rules.md §8.3)', () => {
  it('holds the completed category in its slot until its animation is done', async () => {
    const { level } = createEngineFixture();
    const { result } = await renderGame(level);
    await readyToComplete(result);

    await tapMove(result, ROSE, 0);

    expect(result.current.state?.foundation[0].categoryCardId).toBeNull();
    expect(result.current.completing).toEqual({
      id: expect.any(Number),
      slotIndex: 0,
      categoryId: flowersId(level),
    });
    expect(completingSlot(result)).toEqual({
      key: result.current.completing?.id,
      categoryName: 'Flowers',
      requiredCount: 2,
    });
    expect(result.current.celebration?.categoryName).toBe('Flowers');

    const id = result.current.completing?.id ?? -1;
    await act(async () => result.current.onCompletionDone(id - 1));
    expect(result.current.completing).not.toBeNull();

    await act(async () => result.current.onCompletionDone(id));
    expect(result.current.completing).toBeNull();
    expect(completingSlot(result)).toBeNull();
  });

  it('holds a category completed by a drop', async () => {
    const { result } = await renderGame();
    await readyToComplete(result);

    await act(async () => {
      result.current.beginDrag(ROSE);
    });
    await act(async () => {
      await result.current.dropCard({ kind: 'foundation', slotIndex: 0 });
    });

    expect(result.current.completing?.slotIndex).toBe(0);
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

    expect(result.current.state?.foundation[0].categoryCardId).toBeNull();
    expect(result.current.completing).toEqual({
      id: expect.any(Number),
      slotIndex: 0,
      categoryId: flowersId(level),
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

    expect(result.current.state?.completedCategoryIds).toEqual([flowersId(level)]);
    expect(result.current.completing).toEqual({
      id: expect.any(Number),
      slotIndex: 0,
      categoryId: flowersId(level),
    });
    expect(result.current.pulse).toBeNull();
  });

  it('does not hold when the word also completes the level', async () => {
    const { level } = createFixture({
      categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
      tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
      drawPile: [wordCardId('flowers', 'Rose')],
    });
    const { result } = await renderGame(level);
    await readyToComplete(result);

    await tapMove(result, ROSE, 0);

    expect(result.current.viewModel?.isLevelCompleted).toBe(true);
    expect(result.current.celebration?.categoryName).toBe('Flowers');
    expect(result.current.completing).toBeNull();
  });

  it('ends the hold on the next action, so a new category in the slot shows at once', async () => {
    const { result } = await renderGame();
    await readyToComplete(result);
    await tapMove(result, ROSE, 0);
    expect(result.current.completing).not.toBeNull();

    await tapMove(result, PETS, 0);

    expect(result.current.completing).toBeNull();
    expect(result.current.viewModel?.foundationSlots[0].categoryName).toBe('Pets');
  });

  it.each(['undo', 'restart', 'reload'] as const)('ends the hold on %s', async (action) => {
    const { result } = await renderGame();
    await readyToComplete(result);
    await tapMove(result, ROSE, 0);
    expect(result.current.completing).not.toBeNull();

    await act(async () => {
      await result.current[action]();
    });
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    expect(result.current.completing).toBeNull();
  });

  it('ends the hold after 1.5 seconds at the latest', async () => {
    const { result } = await renderGame();
    await readyToComplete(result);
    jest.useFakeTimers();
    try {
      await tapMove(result, ROSE, 0);
      expect(result.current.completing).not.toBeNull();

      await act(async () => {
        jest.advanceTimersByTime(1499);
      });
      expect(result.current.completing).not.toBeNull();

      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(result.current.completing).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
