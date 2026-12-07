import fc from 'fast-check';

import { DIFFICULTIES } from '@/domain/generation/difficulty-config';
import {
  generatedLevelId,
  isGeneratedLevelId,
  parseGeneratedLevelId,
} from '@/domain/generation/generated-level-id';

describe('generatedLevelId', () => {
  it('builds gen-<mode>-<seed> with the seed in decimal', () => {
    expect(generatedLevelId('hard', 2847193)).toBe('gen-hard-2847193');
    expect(generatedLevelId('easy', 0)).toBe('gen-easy-0');
    expect(generatedLevelId('medium', 2 ** 32 - 1)).toBe('gen-medium-4294967295');
  });

  it('builds the custom mode’s ID the same way', () => {
    expect(generatedLevelId('custom', 7)).toBe('gen-custom-7');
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

describe('parseGeneratedLevelId', () => {
  it('reads back the mode and seed of any ID generatedLevelId writes', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...DIFFICULTIES, 'custom'),
        fc.integer({ min: 0, max: 2 ** 32 - 1 }),
        (mode, seed) => {
          expect(parseGeneratedLevelId(generatedLevelId(mode, seed))).toEqual({
            mode,
            seed,
          });
        },
      ),
      {
        examples: [
          ['easy', 0],
          ['custom', 7],
          ['hard', 2 ** 32 - 1],
        ],
      },
    );
  });

  it('reads a custom level ID as the custom mode', () => {
    expect(parseGeneratedLevelId('gen-custom-7')).toEqual({ mode: 'custom', seed: 7 });
  });

  it.each([
    ['an empty string', ''],
    ['a shipped level ID', 'level-001'],
    ['the bare prefix', 'gen-'],
    ['an upper-case prefix', 'GEN-easy-1'],
    ['leading text', ' gen-easy-1'],
    ['a missing difficulty', 'gen--1'],
    ['an unknown difficulty', 'gen-expert-1'],
    ['a capitalised difficulty', 'gen-Easy-1'],
    ['a capitalised custom mode', 'gen-Custom-1'],
    ['no seed part', 'gen-easy'],
    ['an empty seed', 'gen-easy-'],
    ['a negative seed', 'gen-easy--1'],
    ['a signed seed', 'gen-easy-+1'],
    ['a fractional seed', 'gen-easy-1.5'],
    ['an exponent seed', 'gen-easy-1e3'],
    ['a hexadecimal seed', 'gen-easy-0x1f'],
    ['a non-numeric seed', 'gen-easy-abc'],
    ['a leading zero', 'gen-easy-01'],
    ['a doubled zero', 'gen-easy-00'],
    ['a seed above 32 bits', 'gen-easy-4294967296'],
    ['trailing letters', 'gen-easy-1x'],
    ['a trailing segment', 'gen-easy-1-2'],
    ['a trailing space', 'gen-easy-1 '],
    ['a trailing newline', 'gen-easy-1\n'],
  ])('returns null for %s', (_case, id) => {
    expect(parseGeneratedLevelId(id)).toBeNull();
  });
});
