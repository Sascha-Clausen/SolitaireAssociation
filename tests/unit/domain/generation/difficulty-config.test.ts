import {
  DIFFICULTIES,
  DIFFICULTY_CONFIG,
  GENERATOR_VERSION,
} from '@/domain/generation/difficulty-config';

describe('DIFFICULTY_CONFIG', () => {
  it('lists the three difficulties from easiest to hardest', () => {
    expect(DIFFICULTIES).toEqual(['easy', 'medium', 'hard']);
  });

  it('matches the knob table in docs/level-format.md section 11.2', () => {
    expect(DIFFICULTY_CONFIG.easy).toMatchObject({
      name: 'Easy',
      categories: 3,
      columns: 5,
      maxFaceDownPerColumn: 1,
      drawPile: { min: 4, max: 6 },
      recycles: { min: 0, max: 0 },
      mixing: 0.3,
      slack: 0.6,
    });
    expect(DIFFICULTY_CONFIG.medium).toMatchObject({
      name: 'Medium',
      categories: 4,
      columns: 6,
      maxFaceDownPerColumn: 2,
      drawPile: { min: 7, max: 9 },
      recycles: { min: 0, max: 1 },
      mixing: 0.55,
      slack: 0.35,
    });
    expect(DIFFICULTY_CONFIG.hard).toMatchObject({
      name: 'Hard',
      categories: 5,
      columns: 7,
      maxFaceDownPerColumn: 3,
      drawPile: { min: 10, max: 12 },
      recycles: { min: 1, max: Number.POSITIVE_INFINITY },
      mixing: 0.8,
      slack: 0.15,
    });
  });

  it('uses 3 foundation slots, 4 words per category and a ±15 point mixing band everywhere', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CONFIG[difficulty]).toMatchObject({
        foundationSlots: 3,
        wordsPerCategory: 4,
        mixingTolerance: 0.15,
      });
    }
  });

  it('gives every difficulty a non-negative maxExtraMoves', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(Number.isInteger(DIFFICULTY_CONFIG[difficulty].maxExtraMoves)).toBe(true);
      expect(DIFFICULTY_CONFIG[difficulty].maxExtraMoves).toBeGreaterThanOrEqual(0);
    }
  });

  it('has a positive integer generator version', () => {
    expect(Number.isInteger(GENERATOR_VERSION)).toBe(true);
    expect(GENERATOR_VERSION).toBeGreaterThan(0);
  });
});
