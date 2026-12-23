import type { GameSaveV2 } from '@/application/ports/game-repository';
import { GENERATOR_VERSION, type Difficulty } from '@/domain/generation/difficulty-config';
import { generateLevel } from '@/domain/generation/generate-level';
import { generatedLevelId, parseGeneratedLevelId } from '@/domain/generation/generated-level-id';
import { solveLevel } from '@/domain/generation/solver';
import type { WordBank } from '@/domain/generation/word-bank';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import { replaySolution } from '@/domain/generation/replay-solution';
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

/** A generated game finished with the generator's own solution. */
export function completedSave(seed: number, difficulty: Difficulty): GameSaveV2 {
  const generated = generateLevel(seed, difficulty, TEST_WORD_BANK);
  if (!generated.ok) {
    throw new Error(`Seed ${seed} (${difficulty}) failed: ${generated.reason}`);
  }
  const replayed = replaySolution(generated.level, generated.solution);
  if (!replayed.ok) {
    throw new Error(`Seed ${seed} (${difficulty}) did not replay: ${replayed.reason}`);
  }

  return { ...freshSave(seed, difficulty), state: replayed.state };
}

/**
 * A save of a game in `level`, the way every game now starts: a fixture level played as a Custom
 * game. A fresh state unless `state` is given. The metadata follows the level ID, so the real
 * repository accepts the save of a level with a generated ID.
 */
export function savedGame(level: LevelDefinition, state?: GameState): GameSaveV2 {
  const id = parseGeneratedLevelId(level.id);
  return {
    level,
    generation: {
      seed: id?.seed ?? 1,
      difficulty: id?.mode ?? 'custom',
      generatorVersion: GENERATOR_VERSION,
    },
    state: state ?? initializeGameState(level),
  };
}

/** `level` under the ID a Custom game with this seed gets, so a real save of it validates. */
export function asGeneratedLevel(level: LevelDefinition, seed = 1): LevelDefinition {
  return { ...level, id: generatedLevelId('custom', seed) };
}

export type SolvedLevel = {
  readonly actions: readonly GameAction[];
  readonly finalState: GameState;
};

/** A winning line for a small fixture level, found by the solver and replayed through the engine. */
export function solveFixtureLevel(level: LevelDefinition): SolvedLevel {
  const { solution } = solveLevel(level, { seed: 1 });
  if (solution === null) {
    throw new Error(`The solver found no solution for "${level.id}".`);
  }

  const replay = replaySolution(level, solution);
  if (!replay.ok) {
    throw new Error(`The solver's solution for "${level.id}" does not replay: ${replay.reason}.`);
  }

  return { actions: solution, finalState: replay.state };
}

/**
 * A valid bank on which some seeds fail: the first category is never together with the other
 * 22, so a seed that shuffles it to the front finds no compatible categories.
 */
const [HUB, ...OTHERS] = TEST_WORD_BANK.categories.slice(0, 23);
export const HUB_WORD_BANK: WordBank = {
  version: 1,
  language: 'en',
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
