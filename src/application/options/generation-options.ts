import {
  BRANCH_LIMIT,
  CANDIDATE_LIMIT,
  CUSTOM_TIME_LIMIT_MS,
  QUICK_PLAY_TIME_LIMIT_MS,
  SEEDS_PER_REQUEST,
  type UnsolvedRank,
} from '../../domain/generation/selection-config';
import { choiceOption, numberOption } from './option-group';

/** `preset` leaves the rank to each mode (`MODE_SELECTION`); the others apply to every mode. */
export type UnsolvedRanking = 'preset' | UnsolvedRank;

/** The Generation section of the Advanced settings (`docs/game-rules.md` §12.4). */
export const GENERATION_OPTIONS = {
  quickPlayTimeLimitMs: numberOption(QUICK_PLAY_TIME_LIMIT_MS, { min: 500, max: 15000, step: 500 }),
  customTimeLimitMs: numberOption(CUSTOM_TIME_LIMIT_MS, { min: 1000, max: 30000, step: 1000 }),
  seedsPerRequest: numberOption(SEEDS_PER_REQUEST, { min: 5, max: 200, step: 5 }),
  candidateLimit: numberOption(CANDIDATE_LIMIT, { min: 1, max: 30, step: 1 }),
  branchLimit: numberOption(BRANCH_LIMIT, { min: 1, max: 50, step: 1 }),
  /**
   * Named `unsolvedRank` before it had `preset`. Every earlier entry holds the old field, touched or
   * not, so the new name lets the presets apply (`docs/adr/0052-each-difficulty-picks-its-level-its-own-way.md`).
   */
  unsolvedRanking: choiceOption<UnsolvedRanking>('preset', ['preset', 'first', 'last']),
};
