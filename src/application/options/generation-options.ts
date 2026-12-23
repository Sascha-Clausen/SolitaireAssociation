import {
  BRANCH_LIMIT,
  CANDIDATE_LIMIT,
  CUSTOM_TIME_LIMIT_MS,
  QUICK_PLAY_TIME_LIMIT_MS,
  SEEDS_PER_REQUEST,
  UNSOLVED_RANK,
  type UnsolvedRank,
} from '../../domain/generation/selection-config';
import { choiceOption, numberOption } from './option-group';

/** The Generation section of the Advanced settings (`docs/game-rules.md` §12.4). */
export const GENERATION_OPTIONS = {
  quickPlayTimeLimitMs: numberOption(QUICK_PLAY_TIME_LIMIT_MS, { min: 500, max: 15000, step: 500 }),
  customTimeLimitMs: numberOption(CUSTOM_TIME_LIMIT_MS, { min: 1000, max: 30000, step: 1000 }),
  seedsPerRequest: numberOption(SEEDS_PER_REQUEST, { min: 5, max: 200, step: 5 }),
  candidateLimit: numberOption(CANDIDATE_LIMIT, { min: 1, max: 30, step: 1 }),
  branchLimit: numberOption(BRANCH_LIMIT, { min: 1, max: 50, step: 1 }),
  unsolvedRank: choiceOption<UnsolvedRank>(UNSOLVED_RANK, ['first', 'last']),
};
