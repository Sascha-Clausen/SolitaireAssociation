import { DEFAULT_CORE_OPTIONS, readStoredOptions } from '@/application/options/stored-options';

describe('stored options', () => {
  it('default to the values the app shipped with, and hold nothing visual', () => {
    expect(DEFAULT_CORE_OPTIONS).toStrictEqual({
      quickPlayTimeLimitMs: 3000,
      customTimeLimitMs: 5000,
      seedsPerRequest: 50,
      candidateLimit: 10,
      branchLimit: 10,
      unsolvedRanking: 'preset',
      associationCost: 'charge',
      undoMode: 'charge',
      undoDepth: 50,
    });
  });

  it.each([null, undefined, 'options', 42, []])('read %p as the defaults', (raw) => {
    expect(readStoredOptions(raw)).toEqual(DEFAULT_CORE_OPTIONS);
  });

  it('check their own fields and carry the others as they are', () => {
    expect(
      readStoredOptions({ undoDepth: 9, branchLimit: 0, anyVisual: 15, anyStyle: 'glow' }),
    ).toEqual({ ...DEFAULT_CORE_OPTIONS, undoDepth: 9, anyVisual: 15, anyStyle: 'glow' });
  });
});
