import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useGame } from '@/presentation/hooks/use-game';
import { movesPulseScale } from '@/presentation/layout/card-motion-pose';
import { createFixture, createRecycleFixture, RECYCLE_SPEC } from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

async function renderGame(moves: number) {
  const { level } =
    moves === RECYCLE_SPEC.moves
      ? createRecycleFixture()
      : createFixture({ ...RECYCLE_SPEC, moves });
  const services = makeServices([level]);
  const hook = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(hook.result.current.board.phase).toBe('ready'));
  return hook.result;
}

describe('the moves badge (docs/game-rules.md §12.2)', () => {
  it('does not pulse from 7 to 6 moves', async () => {
    const result = await renderGame(7);

    await act(async () => result.current.commands.draw());

    expect(result.current.cues.movesPulse).toBeNull();
  });

  it('pulses from 6 to 5 moves, and not on an undo or a restart', async () => {
    const result = await renderGame(6);
    await act(async () => result.current.commands.draw());
    const pulse = result.current.cues.movesPulse;
    expect(pulse).not.toBeNull();

    await act(async () => result.current.commands.undo());
    await act(async () => {
      result.current.commands.restart();
    });

    // The same key: nothing plays again.
    expect(result.current.cues.movesPulse).toBe(pulse);
  });

  it('scales up to 1.15 and rests at 1', () => {
    expect(movesPulseScale(0.5)).toBeCloseTo(1.15);
    expect(movesPulseScale(1)).toBe(1);
  });
});
