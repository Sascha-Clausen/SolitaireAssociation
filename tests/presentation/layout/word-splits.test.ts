import { splitPointOf } from '@/presentation/layout/word-splits';

describe('splitPointOf', () => {
  it('returns the index where a listed word splits, and undefined for an unlisted word', () => {
    expect(splitPointOf('Screwdriver')).toBe(5);
    expect(splitPointOf('Lion')).toBeUndefined();
  });
});
