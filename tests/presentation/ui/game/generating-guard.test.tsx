import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameSession } from '@/application/game-session';
import type { GameAction } from '@/domain/models/game-action';
import { haptics } from '@/presentation/haptics';
import { useGame, type DropResult } from '@/presentation/hooks/use-game';
import type { Destination } from '@/presentation/models/destination';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { savedGame } from '@tests/support/fixtures/generation';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

/** A ready game that can ask for a New level, whose search never finishes. */
async function renderGeneratingGame() {
  const level = createValidLevel();
  const dispatched: GameAction[] = [];
  const restart = jest.fn();
  const wrapSession = (session: GameSession): GameSession => ({
    ...session,
    dispatch: (action) => {
      dispatched.push(action);
      return session.dispatch(action);
    },
    restart: () => {
      restart();
      return session.restart();
    },
  });
  const save = {
    ...savedGame(level),
    generation: { seed: 7, difficulty: 'easy' as const, generatorVersion: 1 },
  };
  const services = makeServices([level], save, wrapSession);
  services.createGeneratedGame = () => new Promise(() => undefined);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.phase).toBe('ready'));
  return { ...rendered, games: services.games, dispatched, restart };
}

type Hook = Awaited<ReturnType<typeof renderGeneratingGame>>['result'];

async function startNewLevel(result: Hook) {
  await act(async () => {
    void result.current.createNewLevel();
  });
  expect(result.current.busy).toBe(true);
}

describe('useGame while a new level is generated', () => {
  it('ignores draw, a card tap, a drag and restart', async () => {
    const { result, games, dispatched, restart } = await renderGeneratingGame();
    await startNewLevel(result);
    const saves = games.saveCount;

    let stack: unknown;
    await act(async () => {
      result.current.draw();
      result.current.pressCard(TEST_CARD_IDS.tulip);
      stack = result.current.beginDrag(TEST_CARD_IDS.tulip);
      await result.current.restart();
    });

    expect(stack).toBeNull();
    expect(dispatched).toEqual([]);
    expect(restart).not.toHaveBeenCalled();
    expect(games.saveCount).toBe(saves);
    expect(result.current.selectedCardId).toBeNull();
  });

  it.each<[string, Destination | null]>([
    ['no target', null],
    ['foundation slot 0', { kind: 'foundation', slotIndex: 0 }],
  ])('cancels a drop on %s without a warning or a sound', async (_label, destination) => {
    const warning = jest.spyOn(haptics, 'warning');
    const { result, dispatched } = await renderGeneratingGame();
    await act(async () => {
      result.current.beginDrag(TEST_CARD_IDS.categoryPets);
    });
    expect(result.current.selectedCardId).toBe(TEST_CARD_IDS.categoryPets);
    await startNewLevel(result);

    let outcome: DropResult | undefined;
    await act(async () => {
      outcome = await result.current.dropCard(destination);
    });

    expect(outcome).toBe('cancelled');
    expect(dispatched).toEqual([]);
    expect(warning).not.toHaveBeenCalled();
    expect(soundPlayer.play).not.toHaveBeenCalledWith('thud');
    expect(result.current.selectedCardId).toBeNull();
    warning.mockRestore();
  });
});
