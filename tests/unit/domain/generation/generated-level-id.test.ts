import { generatedLevelId, isGeneratedLevelId } from '@/domain/generation/generated-level-id';

describe('generatedLevelId', () => {
  it('builds gen-<difficulty>-<seed> with the seed in decimal', () => {
    expect(generatedLevelId('hard', 2847193)).toBe('gen-hard-2847193');
    expect(generatedLevelId('easy', 0)).toBe('gen-easy-0');
    expect(generatedLevelId('medium', 2 ** 32 - 1)).toBe('gen-medium-4294967295');
  });
});

describe('isGeneratedLevelId', () => {
  it.each(['gen-easy-1', 'gen-hard-2847193'])('recognises %s', (id) => {
    expect(isGeneratedLevelId(id)).toBe(true);
  });

  it.each(['level-001', 'generated-1', 'GEN-easy-1', ''])('rejects %s', (id) => {
    expect(isGeneratedLevelId(id)).toBe(false);
  });
});
