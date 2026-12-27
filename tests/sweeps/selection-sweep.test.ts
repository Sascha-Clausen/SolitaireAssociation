import { DIFFICULTIES, type Difficulty } from '@/domain/generation/difficulty-config';
import { generateLevel, measureLevel } from '@/domain/generation/generate-level';
import { selectMostInterestingLevel } from '@/domain/generation/level-selection';
import { replaySolution } from '@/domain/generation/replay-solution';
import {
  BRANCH_LIMIT,
  CANDIDATE_LIMIT,
  MODE_SELECTION,
  SEEDS_PER_REQUEST,
} from '@/domain/generation/selection-config';
import { solveLevel } from '@/domain/generation/solver';
import type { WordBank } from '@/domain/generation/word-bank';
import type { LevelDefinition } from '@/domain/models/level-definition';
import germanHugeWordBank from '@/infrastructure/data/word-bank-de-huge.json';
import germanWordRatings from '@/infrastructure/data/word-ratings-de.json';
import { JsonWordBankRepository } from '@/infrastructure/repositories/json-word-bank-repository';

/**
 * The selection sweep (`docs/generation.md` §6): 20 requests per difficulty, each made like
 * `createGeneratedGame` with the shipped knobs and the default word bank (ADR-0059). It guards the
 * time per request, measured in Node at about 0.25 to 0.6 s with `npm run measure:selection`, and
 * checks every winner.
 */
const REQUESTS = 20;
const MAX_MEAN_REQUEST_MS = 1500;
const SWEEP_TIMEOUT_MS = 180_000;

function selectFor(request: number, difficulty: Difficulty, bank: WordBank) {
  const candidates: {
    seed: number;
    level: LevelDefinition;
    lowerBound: number;
    solver: ReturnType<typeof solveLevel>;
  }[] = [];
  const { maxCandidates, unsolvedRank } = MODE_SELECTION[difficulty];
  const limit = Math.min(CANDIDATE_LIMIT, maxCandidates);
  for (let draw = 1; draw <= SEEDS_PER_REQUEST && candidates.length < limit; draw += 1) {
    const seed = (request * 1000 + draw) >>> 0;
    const generated = generateLevel(seed, difficulty, bank);
    if (generated.ok) {
      candidates.push({
        seed,
        level: generated.level,
        lowerBound: measureLevel(generated.level, generated.solution).lowerBound,
        solver: solveLevel(generated.level, { seed, maxBranches: BRANCH_LIMIT }),
      });
    }
  }
  return selectMostInterestingLevel(candidates, { unsolvedRank }).best;
}

describe.each(DIFFICULTIES)('selection sweep: %s', (difficulty) => {
  it(
    `selects a level within ${MAX_MEAN_REQUEST_MS} ms per request on average`,
    async () => {
      const bank = await new JsonWordBankRepository(germanHugeWordBank, germanWordRatings).load();
      selectFor(0, difficulty, bank); // warm-up
      const problems: string[] = [];

      const started = performance.now();
      for (let request = 1; request <= REQUESTS; request += 1) {
        const best = selectFor(request, difficulty, bank);
        if (best.solver.solution !== null && !replaySolution(best.level, best.solver.solution).ok) {
          problems.push(`request ${request}: the winner's solver solution does not replay`);
        }
      }
      const meanMs = (performance.now() - started) / REQUESTS;

      expect(problems).toEqual([]);
      expect(meanMs).toBeLessThan(MAX_MEAN_REQUEST_MS);
    },
    SWEEP_TIMEOUT_MS,
  );
});
