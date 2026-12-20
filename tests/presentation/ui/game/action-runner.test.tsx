import { useLayoutEffect } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameSession } from '@/application/game-session';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { useGame } from '@/presentation/hooks/use-game';
import { en as strings } from '@/presentation/i18n/strings-en';
import { savedGame } from '@tests/support/fixtures/generation';
import { RECYCLE_SPEC, createLevelFromSpec } from '@tests/support/fixtures/engine';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

/**
 * Wraps every session so dispatches can be held until the test releases them.
 */
function createDispatchGate() {
  const pending: (() => void)[] = [];
  const dispatched: GameAction[] = [];
  const restarts: number[] = [];
  const gate = { hold: false };

  const wrapSession = (session: GameSession): GameSession => ({
    ...session,
    dispatch: (action) => {
      dispatched.push(action);
      if (!gate.hold) {
        return session.dispatch(action);
      }
      return new Promise<GameSessionActionResult>((resolve, reject) => {
        pending.push(() => {
          session.dispatch(action).then(resolve, reject);
        });
      });
    },
    restart: () => {
      restarts.push(1);
      return session.restart();
    },
  });

  const releaseAll = () => {
    while (pending.length > 0) {
      pending.shift()?.();
    }
  };

  return { gate, dispatched, restarts, wrapSession, releaseAll };
}

async function renderGame(
  level: LevelDefinition,
  wrapSession?: (session: GameSession) => GameSession,
) {
  const services = makeServices([level], null, wrapSession);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.phase).toBe('ready'));
  return rendered;
}

function currentState(result: { readonly current: { readonly state: GameState | null } }) {
  const state = result.current.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function drawAndSettle(result: {
  readonly current: { readonly draw: () => void; readonly busy: boolean };
}) {
  await act(async () => {
    result.current.draw();
  });
  await waitFor(() => expect(result.current.busy).toBe(false));
}

function oneMoveLevel(): LevelDefinition {
  return createLevelFromSpec({ ...RECYCLE_SPEC, id: 'level-one-move', moves: 1 });
}

describe('useGame action runner', () => {
  it('draw dispatches and updates state', async () => {
    const { result } = await renderGame(createValidLevel());
    const before = currentState(result);

    await drawAndSettle(result);

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(after.wastePile).toHaveLength(before.wastePile.length + 1);
  });

  it('draw clears selection', async () => {
    const { result } = await renderGame(createValidLevel());

    await act(async () => {
      result.current.pressCard(TEST_CARD_IDS.tulip);
    });
    expect(result.current.selectedCardId).toBe(TEST_CARD_IDS.tulip);

    await drawAndSettle(result);

    expect(result.current.selectedCardId).toBeNull();
  });

  it('recycle dispatches', async () => {
    const { result } = await renderGame(createValidLevel());
    const initialMoves = currentState(result).movesRemaining;

    await drawAndSettle(result);
    await drawAndSettle(result);
    expect(currentState(result).drawPile).toHaveLength(0);

    await act(async () => {
      result.current.recycle();
    });
    await waitFor(() => expect(result.current.busy).toBe(false));

    const state = currentState(result);
    expect(state.drawPile).toHaveLength(2);
    expect(state.wastePile).toHaveLength(0);
    expect(state.movesRemaining).toBe(initialMoves - 3);
  });

  it('busy guard ignores a second action', async () => {
    const control = createDispatchGate();
    const { result } = await renderGame(createValidLevel(), control.wrapSession);
    control.gate.hold = true;

    await act(async () => {
      result.current.draw();
      result.current.draw();
    });

    expect(control.dispatched).toHaveLength(1);
    expect(result.current.busy).toBe(true);

    await act(async () => {
      control.releaseAll();
    });
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(control.dispatched).toHaveLength(1);
  });

  it('ignores card taps while an action is in flight', async () => {
    const control = createDispatchGate();
    const { result } = await renderGame(createValidLevel(), control.wrapSession);
    control.gate.hold = true;

    await act(async () => {
      result.current.draw();
    });
    await act(async () => {
      result.current.pressCard(TEST_CARD_IDS.tulip);
    });

    expect(result.current.selectedCardId).toBeNull();

    await act(async () => {
      control.releaseAll();
    });
    await waitFor(() => expect(result.current.busy).toBe(false));
  });

  it('shows feedback for a rejected move', async () => {
    const { result } = await renderGame(createValidLevel());

    await drawAndSettle(result);
    await drawAndSettle(result);
    await drawAndSettle(result);

    expect(result.current.feedback?.message).toBe(strings.feedback.invalidMove);
  });

  it('stays silent for status rejections', async () => {
    const { result } = await renderGame(oneMoveLevel());

    await drawAndSettle(result);
    expect(currentState(result).status).toBe('OUT_OF_MOVES');

    await drawAndSettle(result);

    expect(result.current.feedback).toBeNull();
    expect(currentState(result).wastePile).toHaveLength(1);
  });

  it('grant adds five moves', async () => {
    const { result } = await renderGame(oneMoveLevel());

    await drawAndSettle(result);
    expect(currentState(result).movesRemaining).toBe(0);

    await act(async () => {
      result.current.grantMoves();
    });
    await waitFor(() => expect(result.current.busy).toBe(false));

    const state = currentState(result);
    expect(state.movesRemaining).toBe(5);
    expect(state.status).toBe('PLAYING');
    expect(result.current.feedback?.message).toBe(strings.feedback.movesGranted(5));
  });

  it('restart resets the board, selection, and feedback', async () => {
    const { result } = await renderGame(createValidLevel());
    const initialMoves = currentState(result).movesRemaining;

    await drawAndSettle(result);
    await drawAndSettle(result);
    await drawAndSettle(result);
    expect(result.current.feedback).not.toBeNull();

    await act(async () => {
      result.current.pressCard(TEST_CARD_IDS.tulip);
    });
    expect(result.current.selectedCardId).toBe(TEST_CARD_IDS.tulip);

    await act(async () => {
      await result.current.restart();
    });

    expect(currentState(result).movesRemaining).toBe(initialMoves);
    expect(result.current.selectedCardId).toBeNull();
    expect(result.current.feedback).toBeNull();
  });

  it('restart is ignored while an action is in flight', async () => {
    const control = createDispatchGate();
    const { result } = await renderGame(createValidLevel(), control.wrapSession);
    control.gate.hold = true;

    await act(async () => {
      result.current.draw();
    });
    await act(async () => {
      await result.current.restart();
    });

    expect(control.restarts).toHaveLength(0);
    expect(result.current.busy).toBe(true);

    await act(async () => {
      control.releaseAll();
    });
    await waitFor(() => expect(result.current.busy).toBe(false));
  });

  it('drops a result that finishes after reload replaced the session', async () => {
    const control = createDispatchGate();
    const { result } = await renderGame(createValidLevel(), control.wrapSession);
    const initialMoves = currentState(result).movesRemaining;
    control.gate.hold = true;

    await act(async () => {
      result.current.draw();
    });
    await act(async () => {
      result.current.reload();
    });
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    expect(result.current.busy).toBe(false);

    await act(async () => {
      control.releaseAll();
    });

    expect(currentState(result).movesRemaining).toBe(initialMoves);
    expect(result.current.busy).toBe(false);

    control.gate.hold = false;
    await drawAndSettle(result);
    expect(currentState(result).movesRemaining).toBe(initialMoves - 1);
  });

  it('resets selection and feedback before commit when switching levels', async () => {
    const levelA: LevelDefinition = { ...createValidLevel(), id: 'level-a' };
    const levelB: LevelDefinition = { ...createValidLevel(), id: 'level-b' };
    const services = makeServices([levelA]);
    const commitsForB: {
      readonly selectedCardId: string | null;
      readonly feedback: string | null;
      readonly busy: boolean;
      readonly newLevelPending: boolean;
      readonly newLevelError: string | null;
    }[] = [];

    const { result, rerender } = await renderHook(
      ({ levelId }: { readonly levelId: string }) => {
        const game = useGame(levelId);
        useLayoutEffect(() => {
          if (levelId === levelB.id) {
            commitsForB.push({
              selectedCardId: game.selectedCardId,
              feedback: game.feedback?.message ?? null,
              busy: game.busy,
              newLevelPending: game.newLevelPending,
              newLevelError: game.newLevelError,
            });
          }
        });
        return game;
      },
      { initialProps: { levelId: levelA.id }, wrapper: makeWrapper(services) },
    );
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    await drawAndSettle(result);
    await drawAndSettle(result);
    await drawAndSettle(result);
    expect(result.current.feedback?.message).toBe(strings.feedback.invalidMove);

    await act(async () => {
      result.current.pressCard(TEST_CARD_IDS.tulip);
    });
    expect(result.current.selectedCardId).toBe(TEST_CARD_IDS.tulip);

    // Every game loads from the one active save, so the second level takes its place.
    services.games.saved = savedGame(levelB);
    await rerender({ levelId: levelB.id });
    await waitFor(() => expect(result.current.level?.id).toBe(levelB.id));

    expect(commitsForB.length).toBeGreaterThan(0);
    expect(commitsForB[0]).toEqual({
      selectedCardId: null,
      feedback: null,
      busy: false,
      newLevelPending: false,
      newLevelError: null,
    });
  });
});
