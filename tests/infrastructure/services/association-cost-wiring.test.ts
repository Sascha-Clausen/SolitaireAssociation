import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import type { GameAction } from '@/domain/models/game-action';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

// docs/game-rules.md §9: the Wrong association option reaches the session, read at each action.

const SETUP: readonly GameAction[] = [
  { type: 'ACTIVATE_CATEGORY', cardId: 'category-pets', slotIndex: 1 },
  { type: 'ACTIVATE_CATEGORY', cardId: 'category-colors', slotIndex: 0 },
] as GameAction[];
const CAT_TO_COLORS = { type: 'ASSIGN_WORD', cardId: 'word-pets-cat', slotIndex: 0 } as GameAction;

async function guessOnce(services: ReturnType<typeof createAppServices>) {
  const session = services.createSession();
  await session.load('level-001');
  for (const action of SETUP) {
    await session.dispatch(action);
  }
  const before = session.getState().movesRemaining;
  const result = await session.dispatch(CAT_TO_COLORS);
  expect(result.outcome?.kind).toBe('INCORRECT_ASSOCIATION');
  return { session, spent: before - session.getState().movesRemaining };
}

describe('association cost wiring', () => {
  it('ships charging one move', async () => {
    expect(DEFAULT_APP_OPTIONS.associationCost).toBe('charge');
    const { spent } = await guessOnce(createAppServices({ storage: new MemoryStorage() }));

    expect(spent).toBe(1);
  });

  it('takes the cost from the starting options', async () => {
    const { spent } = await guessOnce(
      createAppServices({ storage: new MemoryStorage(), options: { associationCost: 'free' } }),
    );

    expect(spent).toBe(0);
  });

  it('reads the cost from the options at each action', async () => {
    const services = createAppServices({ storage: new MemoryStorage() });
    const { session } = await guessOnce(services);

    await services.options.set({ ...services.options.get(), associationCost: 'free' });
    const before = session.getState().movesRemaining;
    await session.dispatch(CAT_TO_COLORS);

    expect(session.getState().movesRemaining).toBe(before);
  });
});
