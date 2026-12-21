import { LOCK_COLORS } from '@/domain/entities/lock';
import {
  customConfig,
  DEFAULT_CUSTOM_SETTINGS,
  type CustomSettings,
} from '@/domain/generation/custom-settings';
import { DIFFICULTIES, DIFFICULTY_CONFIG } from '@/domain/generation/difficulty-config';
import { generateLevel, type AttemptReport } from '@/domain/generation/generate-level';
import { placeLocks, recordWitnessTimeline } from '@/domain/generation/place-locks';
import { createRandom } from '@/domain/generation/random';
import { replaySolution } from '@/domain/generation/replay-solution';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createFixture,
  engineSolution,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

const SEEDS = 50;

function lockedConfig(overrides: Partial<CustomSettings>) {
  return customConfig({ ...DEFAULT_CUSTOM_SETTINGS, ...overrides });
}

function generateLocked(seed: number, overrides: Partial<CustomSettings>) {
  const result = generateLevel(seed, 'custom', TEST_WORD_BANK, {
    config: lockedConfig(overrides),
  });
  if (!result.ok) {
    throw new Error(`Seed ${seed} failed: ${result.reason}`);
  }
  return result;
}

describe('recordWitnessTimeline', () => {
  it('records when each card turns face-up and when the solution first touches it', () => {
    const { level } = createEngineFixture();

    const timeline = recordWitnessTimeline(level, engineSolution());

    expect(timeline).not.toBeNull();
    // Column 0 is [Tulip, Flowers card]: the card is dealt face-up and activated first; Tulip
    // flips when it is exposed and is assigned next.
    expect(timeline?.faceUpAt.get(level.tableau[0][1])).toBe(-1);
    expect(timeline?.faceUpAt.get(level.tableau[0][0])).toBe(0);
    expect(timeline?.touchedAt.get(level.tableau[0][1])).toBe(0);
    expect(timeline?.touchedAt.get(level.tableau[0][0])).toBe(1);
  });

  it('counts the top card a stack lands on as touched', () => {
    const { level } = createFixture({
      categories: [
        { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
        { id: 'pets', name: 'Pets', words: ['Dog'] },
      ],
      tableau: [
        [wordCardId('flowers', 'Tulip')],
        [wordCardId('flowers', 'Rose')],
        [categoryCardId('flowers')],
        [categoryCardId('pets')],
      ],
      drawPile: [wordCardId('pets', 'Dog')],
    });

    const timeline = recordWitnessTimeline(level, [
      {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 1,
        cardId: cardId(wordCardId('flowers', 'Rose')),
        toColumnIndex: 0,
      },
    ]);

    expect(timeline?.touchedAt.get(cardId(wordCardId('flowers', 'Rose')))).toBe(0);
    expect(timeline?.touchedAt.get(cardId(wordCardId('flowers', 'Tulip')))).toBe(0);
  });

  it('returns null when the solution is rejected', () => {
    const { level } = createEngineFixture();

    expect(recordWitnessTimeline(level, [{ type: 'RECYCLE_WASTE' }])).toBeNull();
  });
});

describe('placeLocks', () => {
  it('draws nothing from the random sequence when the config allows no locks', () => {
    const { level } = createEngineFixture();
    const random = createRandom(7);
    const untouched = createRandom(7);

    const locks = placeLocks(level, engineSolution(), DIFFICULTY_CONFIG.easy, random);

    expect(locks).toEqual([]);
    expect(random.nextInt(0, 1_000_000)).toBe(untouched.nextInt(0, 1_000_000));
  });

  it('returns null when the lock band cannot be filled', () => {
    const { level } = createEngineFixture();

    // Four locks with three keys each need more face-up-in-time cards than this level has.
    const config = lockedConfig({ locks: 4, maxKeysPerLock: 3 });
    expect(placeLocks(level, engineSolution(), config, createRandom(3))).toBeNull();
  });
});

describe('generated levels with locks', () => {
  it.each([1, 2, 3, 4])('places exactly %i locks that replay to completion', (count) => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const { level, solution } = generateLocked(seed, { locks: count, maxKeysPerLock: 3 });

      expect(level.locks).toHaveLength(count);
      expect(validateLevelDefinition(level).ok).toBe(true);
      expect(replaySolution(level, solution).ok).toBe(true);
    }
  });

  it('keeps every key face-down at the deal, off the locks and with its own lock', () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const { level } = generateLocked(seed, { locks: 3, maxKeysPerLock: 3 });
      const faceUp = new Map(level.cards.map((card) => [card.id, card.faceUp]));
      const lockCards = new Set(level.locks?.map((lock) => lock.cardId));
      const tableauCards = new Set(level.tableau.flat());
      const keys = (level.locks ?? []).flatMap((lock) => lock.keyCardIds);

      expect(new Set(keys).size).toBe(keys.length);
      for (const lock of level.locks ?? []) {
        expect(tableauCards.has(lock.cardId)).toBe(true);
        expect(lock.keyCardIds.length).toBeGreaterThanOrEqual(1);
        expect(lock.keyCardIds.length).toBeLessThanOrEqual(3);
      }
      for (const keyId of keys) {
        expect(faceUp.get(keyId)).toBe(false);
        expect(lockCards.has(keyId)).toBe(false);
      }
      expect(new Set(level.locks?.map((lock) => lock.color)).size).toBe(level.locks?.length);
      level.locks?.forEach((lock) => expect(LOCK_COLORS).toContain(lock.color));
    }
  });

  it('gives each lock exactly one key when keys per lock is 1', () => {
    const { level } = generateLocked(5, { locks: 4, maxKeysPerLock: 1 });

    expect(level.locks?.map((lock) => lock.keyCardIds.length)).toEqual([1, 1, 1, 1]);
  });

  it('is deterministic for a seed', () => {
    expect(generateLocked(9, { locks: 2 })).toEqual(generateLocked(9, { locks: 2 }));
  });

  it('keeps the move budget of the lock-free level', () => {
    const plain = generateLocked(11, { locks: 0 });
    const locked = generateLocked(11, { locks: 2 });

    // Locks change which attempt is accepted at worst; the budget formula stays the same.
    expect(locked.level.moves).toBe(Math.ceil(locked.solution.length * (1 + 0.35) - 1e-9));
    expect(plain.level.locks).toBeUndefined();
  });

  it('reports the lock count in the attempt measurements', () => {
    const reports: AttemptReport[] = [];
    const result = generateLevel(4, 'custom', TEST_WORD_BANK, {
      config: lockedConfig({ locks: 2 }),
      onAttempt: (report) => reports.push(report),
    });

    expect(result.ok).toBe(true);
    expect(reports[reports.length - 1].measurements.locks).toBe(2);
    expect(reports[reports.length - 1].missed).toEqual([]);
  });

  it('fails an attempt on the locks knob when no level can hold the locks', () => {
    // More key slots than any level has cards that turn face-up in time.
    const config = { ...lockedConfig({ locks: 4 }), keysPerLock: { min: 400, max: 400 } };
    const reports: AttemptReport[] = [];

    const result = generateLevel(4, 'custom', TEST_WORD_BANK, {
      config,
      onAttempt: (report) => reports.push(report),
    });

    expect(result).toEqual({ ok: false, reason: 'KNOBS_OUT_OF_BAND', knobs: ['locks'] });
    expect(reports.every((report) => report.missed.join() === 'locks')).toBe(true);
  });
});

describe('presets', () => {
  it('build Easy levels with no locks property', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const result = generateLevel(seed, 'easy', TEST_WORD_BANK);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.level.locks).toBeUndefined();
      }
    }
  });

  it.each([
    ['medium', 1, 2, 2],
    ['hard', 3, 4, 3],
  ] as const)(
    'build %s levels with %i to %i locks and up to %i keys each',
    (difficulty, min, max, maxKeys) => {
      for (let seed = 1; seed <= 10; seed += 1) {
        const result = generateLevel(seed, difficulty, TEST_WORD_BANK);

        expect(result.ok).toBe(true);
        if (result.ok) {
          const locks = result.level.locks ?? [];
          expect(locks.length).toBeGreaterThanOrEqual(min);
          expect(locks.length).toBeLessThanOrEqual(max);
          for (const lock of locks) {
            expect(lock.keyCardIds.length).toBeGreaterThanOrEqual(1);
            expect(lock.keyCardIds.length).toBeLessThanOrEqual(maxKeys);
            for (const keyId of lock.keyCardIds) {
              const column = result.level.tableau.find((candidate) => candidate.includes(keyId));
              expect(column).toBeDefined();
              expect(column).not.toContain(lock.cardId);
            }
          }
        }
      }
    },
  );
});
