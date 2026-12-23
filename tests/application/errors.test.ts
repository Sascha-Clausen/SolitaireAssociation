import {
  CustomGenerationTimedOutError,
  LevelGenerationFailedError,
  toError,
} from '@/application/errors';

describe('LevelGenerationFailedError', () => {
  it('names the level by its difficulty and keeps the difficulty and reason', () => {
    const error = new LevelGenerationFailedError('medium', 'NO_COMPATIBLE_CATEGORIES');

    expect(error.message).toBe('Could not generate the Medium level.');
    expect(error.difficulty).toBe('medium');
    expect(error.reason).toBe('NO_COMPATIBLE_CATEGORIES');
  });
});

describe('CustomGenerationTimedOutError', () => {
  it('keeps the attempt count and the most-missed check, which may be absent', () => {
    const error = new CustomGenerationTimedOutError(200, { check: 'mixing', missed: 180 }, 5000);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('CustomGenerationTimedOutError');
    expect(error).toMatchObject({ attempts: 200, mostMissed: { check: 'mixing', missed: 180 } });
    expect(new CustomGenerationTimedOutError(0, null, 5000).mostMissed).toBeNull();
  });
});

describe('toError', () => {
  it('returns Error instances unchanged', () => {
    const error = new Error('storage failed');

    expect(toError(error)).toBe(error);
  });

  it('wraps non-Error failure values', () => {
    const error = toError('disk full');

    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('disk full');
  });
});
