import { createAppServices } from '@/infrastructure/services/composition-root';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

/** Storage whose first write takes longest, so unordered writes land newest first. */
class UnevenStorage extends MemoryStorage {
  private readonly delays = [30, 5, 1];
  private readonly writes: Promise<void>[] = [];

  override setItem(key: string, value: string): Promise<void> {
    const delay = this.delays[this.writes.length] ?? 1;
    const write = new Promise<void>((resolve) => setTimeout(resolve, delay)).then(() =>
      super.setItem(key, value),
    );
    this.writes.push(write);
    return write;
  }

  async allLanded(): Promise<void> {
    // A queued write starts only after the one before it, so wait out the longest delay too.
    await new Promise((resolve) => setTimeout(resolve, 60));
    await Promise.all(this.writes);
  }
}

async function loadedGame() {
  const storage = new UnevenStorage();
  const services = createAppServices({ storage });
  const session = services.createSession();
  await session.load('gen-easy-7');
  return { storage, services, session };
}

describe('saving in the background', () => {
  it('restores the state after the last of three quick moves', async () => {
    const { storage, services, session } = await loadedGame();

    const moves = [1, 2, 3].map(() => session.dispatch({ type: 'DRAW_CARD' }));
    const reloaded = await services.createSession().load('gen-easy-7');
    await Promise.all(moves);
    await storage.allLanded();

    expect(reloaded.state).toEqual(session.getState());
    expect(reloaded.state.wastePile).toHaveLength(3);
    expect((await services.createSession().load('gen-easy-7')).state).toEqual(session.getState());
  });

  it('does not bring back a cancelled game', async () => {
    const { storage, services, session } = await loadedGame();

    const move = session.dispatch({ type: 'DRAW_CARD' });
    await services.cancelGame();
    await move;
    await storage.allLanded();

    await expect(services.loadActiveSave()).resolves.toBeNull();
  });
});
