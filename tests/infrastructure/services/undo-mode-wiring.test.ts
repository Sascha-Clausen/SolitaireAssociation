import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

async function playFirstMove(services: ReturnType<typeof createAppServices>) {
  const session = services.createSession();
  const loaded = await session.load('level-001');
  const [first] = buildShippedLevelSolution(loaded.level).actions;
  await session.dispatch(first);
  return { session, initialMoves: loaded.state.movesRemaining };
}

describe('undo mode wiring', () => {
  it('ships in charge mode', () => {
    expect(DEFAULT_APP_OPTIONS.undoMode).toBe('charge');
  });

  it('gives sessions the shipped undo mode', async () => {
    const { session, initialMoves } = await playFirstMove(
      createAppServices({ storage: new MemoryStorage() }),
    );

    const undone = await session.undo();

    expect(undone.state.movesRemaining).toBe(initialMoves - 1);
  });

  it('takes the undo mode from the starting options', async () => {
    const { session, initialMoves } = await playFirstMove(
      createAppServices({ storage: new MemoryStorage(), options: { undoMode: 'refund' } }),
    );

    const undone = await session.undo();

    expect(undone.state.movesRemaining).toBe(initialMoves);
  });

  it('reads the undo mode from the options at each undo', async () => {
    const services = createAppServices({ storage: new MemoryStorage() });
    const { session, initialMoves } = await playFirstMove(services);

    await services.options.set({ ...services.options.get(), undoMode: 'refund' });
    const undone = await session.undo();

    expect(undone.state.movesRemaining).toBe(initialMoves);
  });

  it('reads the undo depth from the options', async () => {
    const services = createAppServices({ storage: new MemoryStorage(), options: { undoDepth: 1 } });
    const session = services.createSession();
    const loaded = await session.load('level-001');
    const [first, second] = buildShippedLevelSolution(loaded.level).actions;
    await session.dispatch(first);
    await session.dispatch(second);

    await session.undo();

    expect(session.canUndo()).toBe(false);
  });
});
