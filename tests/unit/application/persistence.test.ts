import { toError } from '@/application/persistence';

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
