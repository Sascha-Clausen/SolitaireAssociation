import { loadAvoidCategories, searchCandidates } from '@/application/use-cases/search-candidates';
import { freshSave } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  FakeGenerationClock,
  InMemoryGameRepository,
} from '@tests/support/fakes/in-memory-repositories';

const ONE = { candidates: 1, branches: 1 } as const;
const BASE = { mode: 'medium', wordBank: TEST_WORD_BANK, avoid: [], timeLimitMs: 1000 } as const;

describe('searchCandidates', () => {
  it('stops at the candidate limit', async () => {
    const clock = new FakeGenerationClock();
    const candidates = await searchCandidates(
      { seedSource: () => 7, clock },
      { ...BASE, selection: ONE },
    );

    expect(candidates).toHaveLength(1);
    expect(clock.yields).toBe(0);
  });

  it('stops at the seed cap and yields between seeds', async () => {
    const clock = new FakeGenerationClock();
    const candidates = await searchCandidates(
      { seedSource: () => 7, clock },
      { ...BASE, selection: { candidates: 10, branches: 1 }, seedCap: 3 },
    );

    expect(candidates).toHaveLength(3);
    expect(clock.yields).toBe(2);
  });

  it('stops when the time limit has passed', async () => {
    const clock = new FakeGenerationClock(400);
    const candidates = await searchCandidates(
      { seedSource: () => 7, clock },
      { ...BASE, selection: { candidates: 50, branches: 1 } },
    );

    expect(candidates).toHaveLength(4);
  });

  it('reports each failed seed and returns no candidates', async () => {
    const reasons: string[] = [];
    const candidates = await searchCandidates(
      { seedSource: () => 1, clock: new FakeGenerationClock() },
      {
        ...BASE,
        wordBank: { ...TEST_WORD_BANK, categories: [] },
        seedCap: 2,
        onFailure: (r) => reasons.push(r),
      },
    );

    expect(candidates).toEqual([]);
    expect(reasons).toHaveLength(2);
  });
});

describe('loadAvoidCategories', () => {
  it('lists the saved level categories, or none without a save', async () => {
    const games = new InMemoryGameRepository();
    await expect(loadAvoidCategories({ games })).resolves.toEqual([]);

    const save = freshSave(3, 'easy');
    await games.save(save);

    await expect(loadAvoidCategories({ games })).resolves.toEqual(
      save.level.categories.map((category) => category.id),
    );
  });
});
