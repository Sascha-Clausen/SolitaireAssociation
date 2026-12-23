import { DEFAULT_CORE_OPTIONS, type StoredOptions } from '@/application/options/stored-options';
import type { GameAction } from '@/domain/models/game-action';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { seedEngineGame } from '@tests/support/fixtures/seed-game';

// docs/game-rules.md §9: the Wrong association option reaches the session, read at each action.

const SETUP: readonly GameAction[] = [
  { type: 'ACTIVATE_CATEGORY', cardId: 'category-flowers', slotIndex: 0 },
] as GameAction[];
const RED_TO_FLOWERS = {
  type: 'ASSIGN_WORD',
  cardId: 'word-colors-red',
  slotIndex: 0,
} as GameAction;

async function guessOnce(options: { readonly options?: Partial<StoredOptions> } = {}) {
  const storage = new MemoryStorage();
  const services = createAppServices({ storage, ...options });
  const session = services.createSession();
  await session.load((await seedEngineGame(storage)).id);
  for (const action of SETUP) {
    await session.dispatch(action);
  }
  const before = session.getState().movesRemaining;
  const result = await session.dispatch(RED_TO_FLOWERS);
  expect(result.outcome?.kind).toBe('INCORRECT_ASSOCIATION');
  return { services, session, spent: before - session.getState().movesRemaining };
}

describe('association cost wiring', () => {
  it('ships charging one move', async () => {
    expect(DEFAULT_CORE_OPTIONS.associationCost).toBe('charge');
    const { spent } = await guessOnce();

    expect(spent).toBe(1);
  });

  it('takes the cost from the starting options', async () => {
    const { spent } = await guessOnce({ options: { associationCost: 'free' } });

    expect(spent).toBe(0);
  });

  it('reads the cost from the options at each action', async () => {
    const { services, session } = await guessOnce();

    await services.options.set({ ...services.options.get(), associationCost: 'free' });
    const before = session.getState().movesRemaining;
    await session.dispatch(RED_TO_FLOWERS);

    expect(session.getState().movesRemaining).toBe(before);
  });
});
