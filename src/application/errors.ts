import { DIFFICULTY_CONFIG, type Difficulty } from '../domain/generation/difficulty-config';
import type { GenerationFailureReason, Knob } from '../domain/generation/generate-level';

/** The thrown value as an `Error`, because JavaScript can throw anything. */
export function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

export class LevelGenerationFailedError extends Error {
  readonly difficulty: Difficulty;
  readonly reason: GenerationFailureReason;

  constructor(difficulty: Difficulty, reason: GenerationFailureReason) {
    super(`Could not generate the ${DIFFICULTY_CONFIG[difficulty].name} level.`);
    this.name = 'LevelGenerationFailedError';
    this.difficulty = difficulty;
    this.reason = reason;
  }
}

export class LevelNotFoundError extends Error {
  readonly levelId: string;

  constructor(levelId: string) {
    super(`Level "${levelId}" was not found.`);
    this.name = 'LevelNotFoundError';
    this.levelId = levelId;
  }
}

export class GameSessionNotLoadedError extends Error {
  constructor() {
    super('GameSession.load must be called before using the session.');
    this.name = 'GameSessionNotLoadedError';
  }
}

/** A check a Custom attempt can miss: no deck (`categories`), or a generator knob. */
export type CustomCheck = 'categories' | Knob;

/** The check that the most attempts missed, and how many did. */
export type MostMissedCheck = { readonly check: CustomCheck; readonly missed: number };

/**
 * A Custom search ran out of time. `attempts` counts the construction attempts and the seeds with
 * no deck; `mostMissed` names the check that failed most often, or is `null` when none did.
 */
export class CustomGenerationTimedOutError extends Error {
  readonly attempts: number;
  readonly mostMissed: MostMissedCheck | null;
  /** The time limit the search ran with, in milliseconds. */
  readonly timeLimitMs: number;

  constructor(attempts: number, mostMissed: MostMissedCheck | null, timeLimitMs: number) {
    super('No Custom level was generated within the time limit.');
    this.name = 'CustomGenerationTimedOutError';
    this.attempts = attempts;
    this.mostMissed = mostMissed;
    this.timeLimitMs = timeLimitMs;
  }
}

/** The caller cancelled the level search, so no game was saved. */
export class GenerationCancelledError extends Error {
  constructor() {
    super('Level generation was cancelled.');
    this.name = 'GenerationCancelledError';
  }
}
