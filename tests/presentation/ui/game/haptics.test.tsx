import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameSession } from '@/application/game-session';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { haptics } from '@/presentation/haptics';
import { useGame } from '@/presentation/hooks/use-game';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { createDispatchSpy, makeServices, makeWrapper } from '@tests/support/ui/test-services';

jest.mock('@/presentation/haptics', () => ({
  haptics: { select: jest.fn(), move: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));

const select = haptics.select as jest.Mock;
const move = haptics.move as jest.Mock;
const success = haptics.success as jest.Mock;
const warning = haptics.warning as jest.Mock;

beforeEach(() => {
  select.mockClear();
  move.mockClear();
  success.mockClear();
  warning.mockClear();
});

async function renderGame(
  level: LevelDefinition,
  wrapSession?: (session: GameSession) => GameSession,
  services = makeServices([level], null, wrapSession),
) {
  const hook = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(hook.result.current.phase).toBe('ready'));
  return hook;
}

const ONE_DRAW_SPEC = {
  categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
  tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
  drawPile: [wordCardId('flowers', 'Rose')],
};

describe('useGame haptics', () => {
  it('fires the selection haptic when a card is selected', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));

    expect(select).toHaveBeenCalledTimes(1);
  });

  it('does not fire the selection haptic on deselect', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));
    await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));

    expect(result.current.selectedCardId).toBeNull();
    expect(select).toHaveBeenCalledTimes(1);
    expect(move).not.toHaveBeenCalled();
  });

  it('fires the move haptic once for a valid card move', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));
    await act(async () => result.current.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.state?.foundation[0].categoryCardId).not.toBeNull());
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(move).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
  });

  it('fires the selection haptic for a draw', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(select).toHaveBeenCalledTimes(1);
    expect(move).not.toHaveBeenCalled();
    expect(warning).not.toHaveBeenCalled();
  });

  it('fires the selection haptic for a recycle', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.busy).toBe(false));
    select.mockClear();
    await act(async () => result.current.recycle());
    await waitFor(() => expect(result.current.state?.drawPile).toHaveLength(1));
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(select).toHaveBeenCalledTimes(1);
    expect(move).not.toHaveBeenCalled();
    expect(warning).not.toHaveBeenCalled();
  });

  it('fires only the warning haptic for an invalid move', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.busy).toBe(false));
    select.mockClear();
    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(warning).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });

  it('stays silent for a status rejection', async () => {
    const { result } = await renderGame(createFixture({ ...ONE_DRAW_SPEC, moves: 1 }).level);

    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.state?.status).toBe(GAME_STATUS.OUT_OF_MOVES));
    await waitFor(() => expect(result.current.busy).toBe(false));
    select.mockClear();
    move.mockClear();
    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(warning).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });

  it('fires the warning haptic once when a drag is dropped on no target', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);
    await act(async () => result.current.beginDrag(cardId(categoryCardId('flowers'))));
    select.mockClear();

    await act(async () => {
      await result.current.dropCard(null);
    });

    expect(warning).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });

  it('fires the warning haptic once when a drag is dropped on its own source column', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);
    await act(async () => result.current.beginDrag(cardId(categoryCardId('flowers'))));
    select.mockClear();

    await act(async () => {
      await result.current.dropCard({ kind: 'tableau', columnIndex: 0 });
    });

    expect(warning).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });

  it('fires the warning haptic for a cancelled drop while Sound is off', async () => {
    const level = createFixture(ONE_DRAW_SPEC).level;
    const services = makeServices([level]);
    await services.playerSettings.set({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
    const { result } = await renderHook(() => useGame(level.id), {
      wrapper: makeWrapper(services),
    });
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => result.current.beginDrag(cardId(categoryCardId('flowers'))));

    await act(async () => {
      await result.current.dropCard(null);
    });

    expect(warning).toHaveBeenCalledTimes(1);
  });

  it('fires no warning haptic when a drag is cancelled by the system', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);
    await act(async () => result.current.beginDrag(cardId(categoryCardId('flowers'))));

    await act(async () => result.current.cancelDrag());

    expect(warning).not.toHaveBeenCalled();
    expect(result.current.selectedCardId).toBeNull();
  });

  it('fires no warning haptic for a drop refused while another action is in flight', async () => {
    const spy = createDispatchSpy();
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level, spy.wrapSession);
    await act(async () => result.current.beginDrag(cardId(categoryCardId('flowers'))));
    spy.gate.hold = true;
    await act(async () => {
      result.current.draw();
    });
    await waitFor(() => expect(result.current.busy).toBe(true));

    await act(async () => {
      await result.current.dropCard(null);
    });
    expect(warning).not.toHaveBeenCalled();

    await act(async () => {
      spy.releaseAll();
    });
    await waitFor(() => expect(result.current.busy).toBe(false));
  });

  it('fires the success haptic when a category completes', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));
    await act(async () => result.current.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.state?.foundation[0].categoryCardId).not.toBeNull());
    await act(async () => result.current.pressCard(cardId(wordCardId('flowers', 'Tulip'))));
    await act(async () => result.current.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.state?.foundation[0].assignedWordIds).toHaveLength(1),
    );
    await act(async () => result.current.draw());
    await waitFor(() => expect(result.current.state?.wastePile).toHaveLength(1));
    await act(async () => result.current.pressCard(cardId(wordCardId('flowers', 'Rose'))));
    move.mockClear();
    await act(async () => result.current.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.state?.completedCategoryIds).toHaveLength(1));

    expect(success).toHaveBeenCalledTimes(1);
    expect(move).not.toHaveBeenCalled();
  });

  it('passes the current strength for a selection, a move, a drag start and a missed drop', async () => {
    const level = createEngineFixture().level;
    const services = makeServices([level]);
    await services.options.set({ ...services.options.get(), hapticStrength: 'strong' });
    const { result } = await renderGame(level, undefined, services);

    await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));
    expect(select).toHaveBeenLastCalledWith('strong');

    await act(async () => result.current.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(move).toHaveBeenLastCalledWith('strong');

    select.mockClear();
    await act(async () => result.current.beginDrag(cardId(wordCardId('flowers', 'Tulip'))));
    expect(select).toHaveBeenLastCalledWith('strong');

    await act(async () => {
      await result.current.dropCard(null);
    });
    expect(warning).toHaveBeenLastCalledWith('strong');
  });

  it('uses a strength changed while the game is running from the next haptic on', async () => {
    const level = createEngineFixture().level;
    const services = makeServices([level]);
    const { result } = await renderGame(level, undefined, services);

    await act(async () => result.current.pressCard(cardId(categoryCardId('flowers'))));
    expect(select).toHaveBeenLastCalledWith('light');

    await act(async () => {
      await services.options.set({ ...services.options.get(), hapticStrength: 'off' });
    });
    await act(async () => result.current.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.busy).toBe(false));

    expect(move).toHaveBeenLastCalledWith('off');
  });
});
