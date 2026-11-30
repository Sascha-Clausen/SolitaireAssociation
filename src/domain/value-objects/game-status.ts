import { fail, ok, validationIssue, type Result } from '../models/validation';

export const GAME_STATUS = {
  PLAYING: 'PLAYING',
  LEVEL_COMPLETED: 'LEVEL_COMPLETED',
  OUT_OF_MOVES: 'OUT_OF_MOVES',
} as const;

export type GameStatus = (typeof GAME_STATUS)[keyof typeof GAME_STATUS];

export const GAME_STATUSES: readonly GameStatus[] = [
  GAME_STATUS.PLAYING,
  GAME_STATUS.LEVEL_COMPLETED,
  GAME_STATUS.OUT_OF_MOVES,
];

export function isGameStatus(value: unknown): value is GameStatus {
  return typeof value === 'string' && (GAME_STATUSES as readonly string[]).includes(value);
}

export function parseGameStatus(value: unknown, path = 'status'): Result<GameStatus> {
  if (!isGameStatus(value)) {
    return fail([
      validationIssue(
        'GAME_STATUS_INVALID',
        path,
        `Game status must be one of: ${GAME_STATUSES.join(', ')}.`,
      ),
    ]);
  }

  return ok(value);
}
