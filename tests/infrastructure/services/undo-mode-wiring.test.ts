import { createAppServices, UNDO_MODE } from '@/infrastructure/services/composition-root';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

async function undoFirstMove(services: ReturnType<typeof createAppServices>) {
  const session = services.createSession();
  const loaded = await session.load('level-001');
  const [first] = buildShippedLevelSolution(loaded.level).actions;
  await session.dispatch(first);
  const undone = await session.undo();
  return { initialMoves: loaded.state.movesRemaining, undone };
}

describe('undo mode wiring', () => {
  it('ships in charge mode', () => {
    expect(UNDO_MODE).toBe('charge');
  });

  it('gives sessions the shipped undo mode', async () => {
    const { initialMoves, undone } = await undoFirstMove(
      createAppServices({ storage: new MemoryStorage() }),
    );

    expect(undone.state.movesRemaining).toBe(initialMoves - 1);
  });

  it('accepts an undo mode override', async () => {
    const { initialMoves, undone } = await undoFirstMove(
      createAppServices({ storage: new MemoryStorage(), undoMode: 'refund' }),
    );

    expect(undone.state.movesRemaining).toBe(initialMoves);
  });
});
