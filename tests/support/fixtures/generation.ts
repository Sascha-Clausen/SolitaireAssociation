import type { GameSaveV2 } from '@/application/ports/game-repository';
import { GENERATOR_VERSION, type Difficulty } from '@/domain/generation/difficulty-config';
import { generateLevel } from '@/domain/generation/generate-level';
import type { WordBank } from '@/domain/generation/word-bank';
import { initializeGameState } from '@/domain/services/game-initializer';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

/** The level this seed and difficulty make from `TEST_WORD_BANK` with nothing avoided. */
export function generatedLevel(seed: number, difficulty: Difficulty) {
  const result = generateLevel(seed, difficulty, TEST_WORD_BANK);
  if (!result.ok) {
    throw new Error(`Seed ${seed} (${difficulty}) failed: ${result.reason}`);
  }

  return result.level;
}

/** The save expected for a new game from this seed and difficulty with `TEST_WORD_BANK`. */
export function freshSave(seed: number, difficulty: Difficulty): GameSaveV2 {
  const level = generatedLevel(seed, difficulty);

  return {
    level,
    generation: { seed, difficulty, generatorVersion: GENERATOR_VERSION },
    state: initializeGameState(level),
  };
}

/**
 * A valid bank on which some seeds fail: the first category is never together with the other
 * nine, so a seed that shuffles it to the front finds no compatible categories.
 */
const [HUB, ...OTHERS] = TEST_WORD_BANK.categories.slice(0, 10);
export const HUB_WORD_BANK: WordBank = {
  version: 1,
  categories: [HUB, ...OTHERS],
  neverTogether: OTHERS.map((other) => [HUB.id, other.id] as const),
};

/** The first `count` seeds with this outcome for an easy level from `HUB_WORD_BANK`. */
export function hubBankSeeds(outcome: 'ok' | 'NO_COMPATIBLE_CATEGORIES', count: number): number[] {
  const seeds: number[] = [];
  for (let seed = 0; seed < 10_000 && seeds.length < count; seed += 1) {
    const result = generateLevel(seed, 'easy', HUB_WORD_BANK);
    if ((result.ok ? 'ok' : result.reason) === outcome) {
      seeds.push(seed);
    }
  }
  if (seeds.length < count) {
    throw new Error(`Found only ${seeds.length} of ${count} seeds with outcome ${outcome}`);
  }

  return seeds;
}
