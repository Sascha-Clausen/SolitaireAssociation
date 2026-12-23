import { DEFAULT_CORE_OPTIONS } from '@/application/options/stored-options';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { engineSolution } from '@tests/support/fixtures/engine';
import { seedEngineGame } from '@tests/support/fixtures/seed-game';

/** A fresh engine fixture game, saved the way every game starts, in the storage `services` reads. */
async function loadGame(services: ReturnType<typeof createAppServices>, storage: MemoryStorage) {
  const session = services.createSession();
  const loaded = await session.load((await seedEngineGame(storage)).id);
  return { session, loaded };
}

async function playFirstMove(
  services: ReturnType<typeof createAppServices>,
  storage: MemoryStorage,
) {
  const { session, loaded } = await loadGame(services, storage);
  const [first] = engineSolution();
  await session.dispatch(first);
  return { session, initialMoves: loaded.state.movesRemaining };
}

describe('undo mode wiring', () => {
  it('ships in charge mode', () => {
    expect(DEFAULT_CORE_OPTIONS.undoMode).toBe('charge');
  });

  it('gives sessions the shipped undo mode', async () => {
    const storage = new MemoryStorage();
    const { session, initialMoves } = await playFirstMove(createAppServices({ storage }), storage);

    const undone = await session.undo();

    expect(undone.state.movesRemaining).toBe(initialMoves - 1);
  });

  it('takes the undo mode from the starting options', async () => {
    const storage = new MemoryStorage();
    const { session, initialMoves } = await playFirstMove(
      createAppServices({ storage, options: { undoMode: 'refund' } }),
      storage,
    );

    const undone = await session.undo();

    expect(undone.state.movesRemaining).toBe(initialMoves);
  });

  it('reads the undo mode from the options at each undo', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage });
    const { session, initialMoves } = await playFirstMove(services, storage);

    await services.options.set({ ...services.options.get(), undoMode: 'refund' });
    const undone = await session.undo();

    expect(undone.state.movesRemaining).toBe(initialMoves);
  });

  it('reads the undo depth from the options', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage, options: { undoDepth: 1 } });
    const { session } = await loadGame(services, storage);
    const [first, second] = engineSolution();
    await session.dispatch(first);
    await session.dispatch(second);

    await session.undo();

    expect(session.canUndo()).toBe(false);
  });
});
