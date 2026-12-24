import {
  DIFFICULTIES,
  DIFFICULTY_CONFIG,
  type Difficulty,
} from '@/domain/generation/difficulty-config';
import { findOutOfBand, generateLevel, measureLevel } from '@/domain/generation/generate-level';
import { replaySolution } from '@/domain/generation/replay-solution';
import type { WordBank } from '@/domain/generation/word-bank';
import { wordsWithin } from '@/domain/generation/word-ratings';
import { WORD_BANK_IDS, type WordBankId } from '@/application/player-settings/word-banks';
import type { GameAction } from '@/domain/models/game-action';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import germanWordBank from '@/infrastructure/data/word-bank-de.json';
import germanHugeWordBank from '@/infrastructure/data/word-bank-de-huge.json';
import germanLargeWordBank from '@/infrastructure/data/word-bank-de-large.json';
import englishWordBank from '@/infrastructure/data/word-bank.json';
import hugeWordBank from '@/infrastructure/data/word-bank-huge.json';
import largeWordBank from '@/infrastructure/data/word-bank-large.json';
import germanWordRatings from '@/infrastructure/data/word-ratings-de.json';
import englishWordRatings from '@/infrastructure/data/word-ratings-en.json';
import { JsonWordBankRepository } from '@/infrastructure/repositories/json-word-bank-repository';

/**
 * The 500-seed sweep (`docs/generation.md` §6): base seeds 1..500 per difficulty. For base seed s,
 * seeds s, s+1, ... s+49 (each `>>> 0`) are tried in order, and the first one `generateLevel`
 * accepts is the level under test.
 */
const BASE_SEEDS = 500;
const SEEDS_PER_BASE_SEED = 50;
const WARM_UP_SEEDS = 20;
const MAX_GENERATION_MS = 100;
const SWEEP_TIMEOUT_MS = 120_000;

type AcceptedLevel = {
  readonly seed: number;
  readonly level: LevelDefinition;
  readonly solution: readonly GameAction[];
  /** Milliseconds spent in the accepted `generateLevel` call only. */
  readonly generationMs: number;
};

function firstAccepted(
  baseSeed: number,
  difficulty: Difficulty,
  bank: WordBank,
): AcceptedLevel | null {
  for (let offset = 0; offset < SEEDS_PER_BASE_SEED; offset += 1) {
    const seed = (baseSeed + offset) >>> 0;
    const started = performance.now();
    const result = generateLevel(seed, difficulty, bank);
    const generationMs = performance.now() - started;
    if (result.ok) {
      return { seed, level: result.level, solution: result.solution, generationMs };
    }
  }

  return null;
}

/** Every way the accepted level breaks the sweep's checks. */
function problemsFor(accepted: AcceptedLevel, difficulty: Difficulty): string[] {
  const { seed, level, solution } = accepted;
  const problems: string[] = [];

  if (!validateLevelDefinition(level).ok) {
    problems.push(`seed ${seed}: level does not validate`);
  }

  const replay = replaySolution(level, solution);
  if (!replay.ok) {
    problems.push(`seed ${seed}: replay fails with ${replay.reason}`);
  } else {
    if (replay.state.status !== GAME_STATUS.LEVEL_COMPLETED) {
      problems.push(`seed ${seed}: replay ends ${replay.state.status}`);
    }
    if (replay.movesUsed > level.moves) {
      problems.push(`seed ${seed}: replay uses ${replay.movesUsed} of ${level.moves} moves`);
    }
  }

  // The extraMoves knob covers `solutionLength - lowerBound <= maxExtraMoves`.
  const outOfBand = findOutOfBand(measureLevel(level, solution), DIFFICULTY_CONFIG[difficulty]);
  if (outOfBand.length > 0) {
    problems.push(`seed ${seed}: knobs out of band: ${outOfBand.join(', ')}`);
  }

  return problems;
}

const BANK_FILES: Readonly<Record<WordBankId, unknown>> = {
  english: englishWordBank,
  'english-large': largeWordBank,
  'english-huge': hugeWordBank,
  german: germanWordBank,
  'german-large': germanLargeWordBank,
  'german-huge': germanHugeWordBank,
};

describe.each(WORD_BANK_IDS)('generation sweep, %s word bank', (id) => {
  let bank: WordBank;

  beforeAll(async () => {
    const ratings = id.startsWith('german') ? germanWordRatings : englishWordRatings;
    bank = await new JsonWordBankRepository(BANK_FILES[id], ratings).load();
  });

  describe.each(DIFFICULTIES)('%s', (difficulty) => {
    const accepted: AcceptedLevel[] = [];
    const missing: number[] = [];

    beforeAll(() => {
      // Warm up the JIT so the timing check measures steady-state generation.
      for (let seed = 1; seed <= WARM_UP_SEEDS; seed += 1) {
        generateLevel(seed, difficulty, bank);
      }

      for (let baseSeed = 1; baseSeed <= BASE_SEEDS; baseSeed += 1) {
        const level = firstAccepted(baseSeed, difficulty, bank);
        if (level === null) {
          missing.push(baseSeed);
        } else {
          accepted.push(level);
        }
      }
    }, SWEEP_TIMEOUT_MS);

    it('every base seed has an accepted seed within 50', () => {
      expect(missing).toEqual([]);
    });

    it('every accepted level is valid, replayable and in band', () => {
      const problems = accepted.flatMap((level) => problemsFor(level, difficulty));

      expect({ count: problems.length, first: problems.slice(0, 10) }).toEqual({
        count: 0,
        first: [],
      });
    });

    it('every accepted level uses only names and words within the word rating limit', () => {
      const { maxWordRating } = DIFFICULTY_CONFIG[difficulty];
      const allowed = new Map(
        bank.categories.map((category) => [
          category.id,
          new Set(wordsWithin(category, maxWordRating)),
        ]),
      );
      const rare = accepted.flatMap(({ seed, level }) =>
        level.cards.flatMap((card) => {
          const words = allowed.get(card.categoryId);
          const fits = card.type === 'word' ? words?.has(card.text) : (words?.size ?? 0) > 0;
          return fits ? [] : [`seed ${seed}: ${card.id}`];
        }),
      );

      expect({ count: rare.length, first: rare.slice(0, 10) }).toEqual({ count: 0, first: [] });
    });

    it('every accepted level has its lock and key count in band, with no key face-up at the deal and every key in the tableau outside the column of its lock', () => {
      const { locks: lockBand, keysPerLock } = DIFFICULTY_CONFIG[difficulty];
      const problems = accepted.flatMap(({ seed, level }) => {
        const found: string[] = [];
        const locks = level.locks ?? [];
        if (locks.length < lockBand.min || locks.length > lockBand.max) {
          found.push(`seed ${seed}: ${locks.length} locks`);
        }
        for (const lock of locks) {
          if (
            lock.keyCardIds.length < keysPerLock.min ||
            lock.keyCardIds.length > keysPerLock.max
          ) {
            found.push(`seed ${seed}: ${lock.keyCardIds.length} keys on ${lock.cardId}`);
          }
          for (const keyId of lock.keyCardIds) {
            if (level.cards.find((card) => card.id === keyId)?.faceUp !== false) {
              found.push(`seed ${seed}: key ${keyId} is face-up at the deal`);
            }
            const keyColumn = level.tableau.findIndex((column) => column.includes(keyId));
            if (keyColumn === -1) {
              found.push(`seed ${seed}: key ${keyId} is not in the tableau`);
            } else if (level.tableau[keyColumn].includes(lock.cardId)) {
              found.push(`seed ${seed}: key ${keyId} lies in the column of its lock`);
            }
          }
        }
        return found;
      });

      expect({ count: problems.length, first: problems.slice(0, 10) }).toEqual({
        count: 0,
        first: [],
      });
    });

    it(`every accepted level generates in under ${MAX_GENERATION_MS} ms`, () => {
      // A slow call is timed a second time: the same seed does the same work, so only a pause of
      // the test machine (other suites run beside this one) can make the two differ.
      const slow = accepted
        .filter((level) => level.generationMs >= MAX_GENERATION_MS)
        .map(({ seed, generationMs }) => {
          const started = performance.now();
          generateLevel(seed, difficulty, bank);
          return { seed, ms: Math.min(generationMs, performance.now() - started) };
        })
        .filter(({ ms }) => ms >= MAX_GENERATION_MS)
        .map(({ seed, ms }) => `seed ${seed}: ${ms.toFixed(1)} ms`);

      expect(slow).toEqual([]);
    });
  });
});
