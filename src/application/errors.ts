import { DIFFICULTY_CONFIG, type Difficulty } from '../domain/generation/difficulty-config';
import type { GenerationFailureReason } from '../domain/generation/generate-level';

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
