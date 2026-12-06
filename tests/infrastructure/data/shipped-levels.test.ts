import { collectActiveCardIds } from '@/domain/rules/accessibility';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { JsonLevelRepository } from '@/infrastructure/repositories/json-level-repository';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';

type ExpectedLevel = {
  readonly id: string;
  readonly name: string;
  readonly categories: number;
  readonly cards: number;
  readonly columns: number;
  readonly foundationSlots: number;
  readonly moves: number;
  readonly drawPile: number;
  readonly tableauCards: number;
};

const SHIPPED_LEVELS: readonly ExpectedLevel[] = [
  {
    id: 'level-001',
    name: 'First Bloom',
    categories: 3,
    cards: 15,
    columns: 5,
    foundationSlots: 3,
    moves: 80,
    drawPile: 6,
    tableauCards: 9,
  },
  {
    id: 'level-002',
    name: 'Everyday Mix',
    categories: 4,
    cards: 20,
    columns: 6,
    foundationSlots: 3,
    moves: 100,
    drawPile: 8,
    tableauCards: 12,
  },
  {
    id: 'level-003',
    name: 'World Tour',
    categories: 5,
    cards: 25,
    columns: 7,
    foundationSlots: 3,
    moves: 120,
    drawPile: 10,
    tableauCards: 15,
  },
];

describe('shipped levels', () => {
  const repository = new JsonLevelRepository();

  it('lists every shipped level with unique IDs', async () => {
    const summaries = await repository.list();

    expect(summaries.map((summary) => summary.id)).toEqual(SHIPPED_LEVELS.map((level) => level.id));
    expect(new Set(summaries.map((summary) => summary.id)).size).toBe(summaries.length);
  });

  it('validates every shipped level against the level format', async () => {
    for (const expected of SHIPPED_LEVELS) {
      const level = await repository.load(expected.id);

      expect(level).not.toBeNull();
      if (level) {
        expect(validateLevelDefinition(level).ok).toBe(true);
      }
    }
  });

  describe.each(SHIPPED_LEVELS)('$id', (expected) => {
    it('matches the shipped lineup', async () => {
      const level = await repository.load(expected.id);

      expect(level).not.toBeNull();
      if (!level) {
        return;
      }

      expect(level.name).toBe(expected.name);
      expect(level.categories).toHaveLength(expected.categories);
      expect(level.cards).toHaveLength(expected.cards);
      expect(level.tableau).toHaveLength(expected.columns);
      expect(level.foundationSlots).toBe(expected.foundationSlots);
      expect(level.moves).toBe(expected.moves);
      expect(level.drawPile).toHaveLength(expected.drawPile);
      expect(level.tableau.flat()).toHaveLength(expected.tableauCards);
      expect(level.categories.every((category) => category.requiredCount === 4)).toBe(true);
    });

    it('has a scripted winning solution within the move budget', async () => {
      const level = await repository.load(expected.id);
      if (!level) {
        throw new Error(`Missing shipped level ${expected.id}.`);
      }

      const { actions, finalState } = buildShippedLevelSolution(level);

      expect(actions.length).toBeGreaterThan(0);
      expect(actions.length).toBeLessThanOrEqual(level.moves);
      expect(finalState.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
      expect(finalState.movesRemaining).toBe(level.moves - actions.length);
      expect(finalState.completedCategoryIds).toHaveLength(level.categories.length);
      expect(finalState.removedCardIds).toHaveLength(level.cards.length);
      expect(collectActiveCardIds(finalState)).toEqual([]);
    });
  });

  it('requires slot reuse when categories outnumber foundation slots', async () => {
    const level2 = await repository.load('level-002');
    const level3 = await repository.load('level-003');

    expect(level2).not.toBeNull();
    expect(level3).not.toBeNull();
    if (level2 && level3) {
      expect(level2.categories.length).toBeGreaterThan(level2.foundationSlots);
      expect(level3.categories.length).toBeGreaterThan(level3.foundationSlots);
    }
  });
});
