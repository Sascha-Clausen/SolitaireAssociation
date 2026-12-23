import { useLayoutEffect } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import { en as strings } from '@/presentation/i18n/strings-en';
import { savedGame } from '@tests/support/fixtures/generation';
import { RECYCLE_SPEC, createLevelFromSpec } from '@tests/support/fixtures/engine';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

async function renderGame(level: LevelDefinition) {
  const services = makeServices([level]);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.board.phase).toBe('ready'));
  return rendered;
}

function currentState(result: { readonly current: UseGameResult }) {
  const state = result.current.board.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function drawAndSettle(result: { readonly current: UseGameResult }) {
  await act(async () => {
    result.current.commands.draw();
  });
  await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
}

function oneMoveLevel(): LevelDefinition {
  return createLevelFromSpec({ ...RECYCLE_SPEC, moves: 1 });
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
      result.current.commands.pressCard(TEST_CARD_IDS.tulip);
    });
    expect(result.current.board.selectedCardId).toBe(TEST_CARD_IDS.tulip);

    await drawAndSettle(result);

    expect(result.current.board.selectedCardId).toBeNull();
  });

  it('recycle dispatches', async () => {
    const { result } = await renderGame(createValidLevel());
    const initialMoves = currentState(result).movesRemaining;

    await drawAndSettle(result);
    await drawAndSettle(result);
    expect(currentState(result).drawPile).toHaveLength(0);

    await act(async () => {
      result.current.commands.recycle();
    });
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    const state = currentState(result);
    expect(state.drawPile).toHaveLength(2);
    expect(state.wastePile).toHaveLength(0);
    expect(state.movesRemaining).toBe(initialMoves - 3);
  });

  it('shows feedback for a rejected move', async () => {
    const { result } = await renderGame(createValidLevel());

    await drawAndSettle(result);
    await drawAndSettle(result);
    await drawAndSettle(result);

    expect(result.current.cues.feedback?.message).toBe(strings.feedback.invalidMove);
  });

  it('stays silent for status rejections', async () => {
    const { result } = await renderGame(oneMoveLevel());

    await drawAndSettle(result);
    expect(currentState(result).status).toBe('OUT_OF_MOVES');

    await drawAndSettle(result);

    expect(result.current.cues.feedback).toBeNull();
    expect(currentState(result).wastePile).toHaveLength(1);
  });

  it('grant adds five moves', async () => {
    const { result } = await renderGame(oneMoveLevel());

    await drawAndSettle(result);
    expect(currentState(result).movesRemaining).toBe(0);

    await act(async () => {
      result.current.commands.grantMoves();
    });
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    const state = currentState(result);
    expect(state.movesRemaining).toBe(5);
    expect(state.status).toBe('PLAYING');
    expect(result.current.cues.feedback?.message).toBe(strings.feedback.movesGranted(5));
  });

  it('grants once for two taps on the same out-of-moves dialog', async () => {
    const { result } = await renderGame(oneMoveLevel());
    await drawAndSettle(result);

    await act(async () => {
      result.current.commands.grantMoves();
      result.current.commands.grantMoves();
    });
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expect(currentState(result).movesRemaining).toBe(5);
  });

  it('restart resets the board, selection, and feedback', async () => {
    const { result } = await renderGame(createValidLevel());
    const initialMoves = currentState(result).movesRemaining;

    await drawAndSettle(result);
    await drawAndSettle(result);
    await drawAndSettle(result);
    expect(result.current.cues.feedback).not.toBeNull();

    await act(async () => {
      result.current.commands.pressCard(TEST_CARD_IDS.tulip);
    });
    expect(result.current.board.selectedCardId).toBe(TEST_CARD_IDS.tulip);

    await act(async () => {
      await result.current.commands.restart();
    });

    expect(currentState(result).movesRemaining).toBe(initialMoves);
    expect(result.current.board.selectedCardId).toBeNull();
    expect(result.current.cues.feedback).toBeNull();
  });

  it('resets selection and feedback before commit when switching levels', async () => {
    const levelA: LevelDefinition = { ...createValidLevel(), id: 'gen-custom-1' };
    const levelB: LevelDefinition = { ...createValidLevel(), id: 'gen-custom-2' };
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
              selectedCardId: game.board.selectedCardId,
              feedback: game.cues.feedback?.message ?? null,
              busy: game.newLevel.pending,
              newLevelPending: game.newLevel.pending,
              newLevelError: game.newLevel.error,
            });
          }
        });
        return game;
      },
      { initialProps: { levelId: levelA.id }, wrapper: makeWrapper(services) },
    );
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    await drawAndSettle(result);
    await drawAndSettle(result);
    await drawAndSettle(result);
    expect(result.current.cues.feedback?.message).toBe(strings.feedback.invalidMove);

    await act(async () => {
      result.current.commands.pressCard(TEST_CARD_IDS.tulip);
    });
    expect(result.current.board.selectedCardId).toBe(TEST_CARD_IDS.tulip);

    // Every game loads from the one active save, so the second level takes its place.
    services.stored.game.saved = savedGame(levelB);
    await rerender({ levelId: levelB.id });
    await waitFor(() => expect(result.current.board.level?.id).toBe(levelB.id));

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
