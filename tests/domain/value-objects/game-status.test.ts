import {
  GAME_STATUS,
  GAME_STATUSES,
  isGameStatus,
  parseGameStatus,
} from '@/domain/value-objects/game-status';

describe('GameStatus', () => {
  it('exposes the three statuses in precedence order', () => {
    expect(GAME_STATUS).toEqual({
      PLAYING: 'PLAYING',
      LEVEL_COMPLETED: 'LEVEL_COMPLETED',
      OUT_OF_MOVES: 'OUT_OF_MOVES',
    });
    expect(GAME_STATUSES).toEqual(['PLAYING', 'LEVEL_COMPLETED', 'OUT_OF_MOVES']);
  });

  it.each(GAME_STATUSES)('parses %s', (status) => {
    const result = parseGameStatus(status);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(status);
    }
  });

  it.each(['', 'DONE', 'playing', null, undefined, 1, {}])(
    'rejects the invalid status %p',
    (value) => {
      const result = parseGameStatus(value);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.issues).toEqual([
          expect.objectContaining({
            code: 'GAME_STATUS_INVALID',
            path: 'status',
          }),
        ]);
      }
    },
  );

  it('narrows with isGameStatus', () => {
    expect(isGameStatus('PLAYING')).toBe(true);
    expect(isGameStatus('DONE')).toBe(false);
  });
});
