import {
  DIFFICULTIES,
  DIFFICULTY_CONFIG,
  GENERATOR_VERSION,
  tableauLayout,
  tableauSize,
} from '@/domain/generation/difficulty-config';

describe('DIFFICULTY_CONFIG', () => {
  it('lists the three difficulties from easiest to hardest', () => {
    expect(DIFFICULTIES).toEqual(['easy', 'medium', 'hard']);
  });

  it('matches the knob table in docs/level-format.md section 11.2', () => {
    expect(DIFFICULTY_CONFIG.easy).toMatchObject({
      name: 'Easy',
      categories: 5,
      columns: 4,
      drawPile: { min: 2, max: Number.POSITIVE_INFINITY },
      recycles: { min: 0, max: 0 },
      mixing: 0.3,
      slack: 0.6,
    });
    expect(DIFFICULTY_CONFIG.medium).toMatchObject({
      name: 'Medium',
      categories: 7,
      columns: 5,
      drawPile: { min: 3, max: Number.POSITIVE_INFINITY },
      recycles: { min: 0, max: 1 },
      mixing: 0.55,
      slack: 0.35,
    });
    expect(DIFFICULTY_CONFIG.hard).toMatchObject({
      name: 'Hard',
      categories: 9,
      columns: 6,
      drawPile: { min: 3, max: Number.POSITIVE_INFINITY },
      recycles: { min: 1, max: Number.POSITIVE_INFINITY },
      mixing: 0.8,
      slack: 0.15,
    });
  });

  it('uses 3 foundation slots, 3 to 9 words per category and a ±15 point mixing band everywhere', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CONFIG[difficulty]).toMatchObject({
        foundationSlots: 3,
        wordsPerCategory: { min: 3, max: 9 },
        mixingTolerance: 0.15,
      });
    }
  });

  it('lets the draw pile start at the cards left over when every category has the fewest words', () => {
    for (const difficulty of DIFFICULTIES) {
      const config = DIFFICULTY_CONFIG[difficulty];

      expect(config.drawPile.min).toBe(
        config.categories * (config.wordsPerCategory.min + 1) - tableauSize(config),
      );
    }
  });

  it('holds at least one more draw pile card than the most recycles the generator aims for', () => {
    for (const difficulty of DIFFICULTIES) {
      const {
        drawPile: { min: drawPile },
        recycles,
      } = DIFFICULTY_CONFIG[difficulty];
      const mostAimedRecycles = Math.min(recycles.max, recycles.min + 1);

      expect(drawPile).toBeGreaterThanOrEqual(mostAimedRecycles + 1);
    }
  });

  it('allows no extra moves on any difficulty', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CONFIG[difficulty].maxExtraMoves).toBe(0);
    }
  });

  it('has the Phase 12 generator version', () => {
    expect(GENERATOR_VERSION).toBe(4);
  });

  it('has no per-column face-down limit, because the layout is fixed', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CONFIG[difficulty]).not.toHaveProperty('maxFaceDownPerColumn');
    }
  });

  it('keeps only the draw steering chance', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(Object.keys(DIFFICULTY_CONFIG[difficulty].steering)).toEqual(['draw']);
    }
  });
});

describe('tableauLayout', () => {
  it('gives each column one more face-down card than the one to its left, starting at 2', () => {
    expect(tableauLayout(DIFFICULTY_CONFIG.easy)).toEqual([2, 3, 4, 5]);
    expect(tableauLayout(DIFFICULTY_CONFIG.medium)).toEqual([2, 3, 4, 5, 6]);
    expect(tableauLayout(DIFFICULTY_CONFIG.hard)).toEqual([2, 3, 4, 5, 6, 7]);
  });
});

describe('tableauSize', () => {
  it('counts every face-down card plus one face-up card per column', () => {
    expect(tableauSize(DIFFICULTY_CONFIG.easy)).toBe(18);
    expect(tableauSize(DIFFICULTY_CONFIG.medium)).toBe(25);
    expect(tableauSize(DIFFICULTY_CONFIG.hard)).toBe(33);
  });
});
