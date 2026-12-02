import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';
import { useGame } from '@/presentation/hooks/use-game';
import { createValidLevel } from '../../fixtures/levels';
import { makeServices, makeWrapper } from './test-services';

describe('useGame action runner', () => {
  const level = createValidLevel();

  async function renderGame() {
    const services = makeServices([level]);
    return renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  }

  it('draw dispatches and updates state', async () => {
    const { result } = await renderGame();
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    const state = result.current.state;
    if (state === null) {
      throw new Error('Expected a loaded game state.');
    }

    const movesBefore = result.current.state!.movesRemaining;
    const wasteBefore = result.current.state!.wastePile.length;

    await act(async () => {
      result.current.draw();
    });

    await waitFor(() => expect(result.current.state!.movesRemaining).toBe(movesBefore - 1));

    const wasteAfter = result.current.state!.wastePile.length;
    expect(wasteAfter).toBe(wasteBefore + 1);
  });
});
