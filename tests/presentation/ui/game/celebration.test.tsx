import { act, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { CategoryCelebration } from '@/presentation/components/category-celebration';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

afterEach(() => {
  jest.restoreAllMocks();
});

async function renderGame(level: LevelDefinition) {
  const services = makeServices([level]);
  const hook = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(hook.result.current.phase).toBe('ready'));
  return hook;
}

/** Activates Flowers in slot 0, assigns Tulip from the tableau, then Rose from the waste. */
async function completeFlowers(result: { readonly current: UseGameResult }) {
  await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));
  await act(async () => result.current.pressFoundationSlot(0));
  await waitFor(() =>
    expect(result.current.state?.foundation[0].categoryCardId).toBe(
      cardId(categoryCardId('flowers')),
    ),
  );

  await act(async () => result.current.pressCard(cardId(wordCardId('flowers', 'Tulip'))));
  await act(async () => result.current.pressFoundationSlot(0));
  await waitFor(() => expect(result.current.state?.foundation[0].assignedWordIds).toHaveLength(1));

  await act(async () => result.current.draw());
  await waitFor(() => expect(result.current.state?.wastePile).toHaveLength(1));

  await act(async () => result.current.pressCard(cardId(wordCardId('flowers', 'Rose'))));
  await act(async () => result.current.pressFoundationSlot(0));
}

describe('CategoryCelebration', () => {
  it('renders the category name', async () => {
    await render(<CategoryCelebration celebration={{ id: 1, categoryName: 'Flowers' }} />);

    expect(screen.getByTestId('category-celebration')).toBeOnTheScreen();
    expect(screen.getByText('Flowers')).toBeOnTheScreen();
  });

  it('renders nothing for null', async () => {
    await render(<CategoryCelebration celebration={null} />);

    expect(screen.queryByTestId('category-celebration')).toBeNull();
  });

  // Live regions are Android-only; VoiceOver on iOS hears only explicit announcements.
  it('speaks the completed category through the screen reader', async () => {
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => undefined);
    // The React Native Jest setup shares one mock across tests.
    announce.mockClear();

    await render(<CategoryCelebration celebration={{ id: 1, categoryName: 'Flowers' }} />);

    expect(announce.mock.calls).toEqual([['Category complete: Flowers']]);
    announce.mockRestore();
  });
});

describe('useGame celebration', () => {
  it('sets the celebration when a category completes', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await completeFlowers(result);

    await waitFor(() => expect(result.current.celebration?.categoryName).toBe('Flowers'));
  });

  it('auto-clears the celebration after 1.2 seconds', async () => {
    const { result } = await renderGame(createEngineFixture().level);
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');

    await completeFlowers(result);
    await waitFor(() => expect(result.current.celebration).not.toBeNull());

    const call = setTimeoutSpy.mock.calls.filter(([, delay]) => delay === 1200).at(-1);
    expect(call).toBeDefined();
    await act(async () => (call?.[0] as () => void)());

    expect(result.current.celebration).toBeNull();
  });

  it('clears the celebration on reload', async () => {
    const { result } = await renderGame(createEngineFixture().level);
    await completeFlowers(result);
    await waitFor(() => expect(result.current.celebration).not.toBeNull());

    await act(async () => result.current.reload());
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    expect(result.current.celebration).toBeNull();
  });

  it('celebrates a category that completes the level', async () => {
    const { level } = createFixture({
      categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
      tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
      drawPile: [wordCardId('flowers', 'Rose')],
    });
    const { result } = await renderGame(level);

    await completeFlowers(result);

    await waitFor(() => expect(result.current.state?.status).toBe(GAME_STATUS.LEVEL_COMPLETED));
    expect(result.current.celebration?.categoryName).toBe('Flowers');
  });
});
