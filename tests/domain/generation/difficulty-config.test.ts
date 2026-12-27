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

  it('matches the knob table in docs/level-format.md section 9.2', () => {
    expect(DIFFICULTY_CONFIG.easy).toMatchObject({
      name: 'Easy',
      columns: 4,
      drawPile: { min: 40, max: Number.POSITIVE_INFINITY },
      recycles: { min: 0, max: 1 },
      mixing: 0.45,
      slack: 0.6,
    });
    expect(DIFFICULTY_CONFIG.medium).toMatchObject({
      name: 'Medium',
      columns: 5,
      drawPile: { min: 50, max: Number.POSITIVE_INFINITY },
      recycles: { min: 0, max: 1 },
      mixing: 0.55,
      slack: 0.35,
    });
    expect(DIFFICULTY_CONFIG.hard).toMatchObject({
      name: 'Hard',
      columns: 5,
      drawPile: { min: 50, max: Number.POSITIVE_INFINITY },
      recycles: { min: 1, max: 1 },
      mixing: 0.8,
      slack: 0.1,
    });
  });

  it('uses 4 foundation slots, 3 to 9 words per category and a ±15 point mixing band everywhere', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CONFIG[difficulty]).toMatchObject({
        foundationSlots: 4,
        wordsPerCategory: { min: 3, max: 9 },
        mixingTolerance: 0.15,
      });
    }
  });

  it('gives every preset a first column of 2 face-down cards and no minimum solution length', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CONFIG[difficulty]).toMatchObject({
        firstColumnFaceDown: 2,
        minSolutionLength: 0,
      });
    }
  });

  it('has no category count: categories are added until the draw pile is full', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CONFIG[difficulty]).not.toHaveProperty('categories');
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

  it('allows everyday words on Easy, less common ones on Medium and every word on Hard', () => {
    expect(DIFFICULTIES.map((difficulty) => DIFFICULTY_CONFIG[difficulty].maxWordRating)).toEqual([
      1, 2, 3,
    ]);
  });

  it('allows no extra moves on any difficulty', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_CONFIG[difficulty].maxExtraMoves).toBe(0);
    }
  });

  it('has the generator version that came with 5 columns on Hard and 4 slots everywhere', () => {
    expect(GENERATOR_VERSION).toBe(9);
  });

  it('matches the lock rows of docs/level-format.md section 9.2', () => {
    expect(DIFFICULTY_CONFIG.easy).toMatchObject({
      locks: { min: 0, max: 0 },
      keysPerLock: { min: 0, max: 0 },
    });
    expect(DIFFICULTY_CONFIG.medium).toMatchObject({
      locks: { min: 1, max: 2 },
      keysPerLock: { min: 1, max: 2 },
    });
    expect(DIFFICULTY_CONFIG.hard).toMatchObject({
      locks: { min: 3, max: 4 },
      keysPerLock: { min: 1, max: 3 },
    });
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
    expect(DIFFICULTIES.map((d) => DIFFICULTY_CONFIG[d].steering.draw)).toEqual([0.6, 0.2, 0.1]);
  });
});

describe('tableauLayout', () => {
  it('gives each column one more face-down card than the one to its left, starting at 2', () => {
    expect(tableauLayout(DIFFICULTY_CONFIG.easy)).toEqual([2, 3, 4, 5]);
    expect(tableauLayout(DIFFICULTY_CONFIG.medium)).toEqual([2, 3, 4, 5, 6]);
    expect(tableauLayout(DIFFICULTY_CONFIG.hard)).toEqual([2, 3, 4, 5, 6]);
  });

  it('starts the first column at firstColumnFaceDown, 0 included', () => {
    expect(tableauLayout({ ...DIFFICULTY_CONFIG.easy, firstColumnFaceDown: 0 })).toEqual([
      0, 1, 2, 3,
    ]);
    expect(tableauLayout({ ...DIFFICULTY_CONFIG.hard, firstColumnFaceDown: 4 })).toEqual([
      4, 5, 6, 7, 8,
    ]);
  });
});

describe('tableauSize', () => {
  it('counts every face-down card plus one face-up card per column', () => {
    expect(tableauSize(DIFFICULTY_CONFIG.easy)).toBe(18);
    expect(tableauSize(DIFFICULTY_CONFIG.medium)).toBe(25);
    expect(tableauSize(DIFFICULTY_CONFIG.hard)).toBe(25);
  });
});
