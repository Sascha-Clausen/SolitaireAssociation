import {
  CUSTOM_SETTING_RANGES,
  customConfig,
  DEFAULT_CUSTOM_SETTINGS,
  isValidCustomSettings,
} from '@/domain/generation/custom-settings';

/** The Custom settings table of `docs/generation.md` §2.1. */
const EXPECTED_RANGES = {
  foundationSlots: { min: 1, max: 6, step: 1, start: 3 },
  columns: { min: 3, max: 8, step: 1, start: 5 },
  firstColumnFaceDown: { min: 0, max: 6, step: 1, start: 2 },
  drawPileMin: { min: 5, max: 120, step: 5, start: 50 },
  recycles: { min: 0, max: 4, step: 1, start: 1 },
  mixing: { min: 0, max: 100, step: 5, start: 55 },
  mixingTolerance: { min: 0, max: 50, step: 5, start: 15 },
  minSolutionLength: { min: 0, max: 400, step: 10, start: 0 },
  slack: { min: 0, max: 200, step: 5, start: 35 },
  drawChance: { min: 0, max: 100, step: 5, start: 40 },
  locks: { min: 0, max: 4, step: 1, start: 0 },
  maxKeysPerLock: { min: 1, max: 3, step: 1, start: 2 },
};

describe('CUSTOM_SETTING_RANGES', () => {
  it('gives each of the twelve settings its range, step and starting value', () => {
    expect(CUSTOM_SETTING_RANGES).toEqual(EXPECTED_RANGES);
  });
});

describe('DEFAULT_CUSTOM_SETTINGS', () => {
  it('starts every setting at its starting value', () => {
    expect(DEFAULT_CUSTOM_SETTINGS).toEqual({
      foundationSlots: 3,
      columns: 5,
      firstColumnFaceDown: 2,
      drawPileMin: 50,
      recycles: 1,
      mixing: 55,
      mixingTolerance: 15,
      minSolutionLength: 0,
      slack: 35,
      drawChance: 40,
      locks: 0,
      maxKeysPerLock: 2,
    });
  });
});

describe('isValidCustomSettings', () => {
  it('accepts the starting values', () => {
    expect(isValidCustomSettings(DEFAULT_CUSTOM_SETTINGS)).toBe(true);
  });

  it('accepts the bottom and top of every range, on its step', () => {
    expect(
      isValidCustomSettings({
        ...DEFAULT_CUSTOM_SETTINGS,
        foundationSlots: 6,
        columns: 3,
        firstColumnFaceDown: 0,
        drawPileMin: 120,
        recycles: 0,
        mixing: 0,
        mixingTolerance: 50,
        minSolutionLength: 400,
        slack: 200,
        drawChance: 0,
        locks: 4,
        maxKeysPerLock: 3,
      }),
    ).toBe(true);
  });

  it.each([
    ['a value above its range', { columns: 9 }],
    ['a value below its range', { recycles: -1 }],
    ['a draw pile minimum of zero', { drawPileMin: 0 }],
    ['a value off its step', { mixing: 57 }],
    ['a value off its step at a large step', { minSolutionLength: 5 }],
    ['more than four locks', { locks: 5 }],
    ['a lock with no key', { maxKeysPerLock: 0 }],
    ['more than three keys', { maxKeysPerLock: 4 }],
    ['a fractional value', { columns: 4.5 }],
    ['NaN', { foundationSlots: Number.NaN }],
    ['a string', { columns: '5' }],
    ['a missing setting', { columns: undefined }],
  ])('rejects %s', (_case, override) => {
    expect(isValidCustomSettings({ ...DEFAULT_CUSTOM_SETTINGS, ...override })).toBe(false);
  });

  it.each([
    ['null', null],
    ['a string', 'settings'],
    ['an empty object', {}],
  ])('rejects %s as settings', (_case, value) => {
    expect(isValidCustomSettings(value)).toBe(false);
  });
});

describe('customConfig', () => {
  it('names the config Custom, with the fixed word counts, every word and no extra moves', () => {
    expect(customConfig(DEFAULT_CUSTOM_SETTINGS)).toMatchObject({
      name: 'Custom',
      wordsPerCategory: { min: 3, max: 9 },
      maxWordRating: 3,
      maxExtraMoves: 0,
    });
  });

  it('turns the starting values into a Medium-shaped config with exactly one recycle', () => {
    expect(customConfig(DEFAULT_CUSTOM_SETTINGS)).toMatchObject({
      foundationSlots: 3,
      columns: 5,
      firstColumnFaceDown: 2,
      drawPile: { min: 50, max: Number.POSITIVE_INFINITY },
      recycles: { min: 1, max: 1 },
      mixing: 0.55,
      mixingTolerance: 0.15,
      slack: 0.35,
      minSolutionLength: 0,
      steering: { draw: 0.4 },
      locks: { min: 0, max: 0 },
      keysPerLock: { min: 1, max: 2 },
    });
  });

  it.each([
    ['foundationSlots', 6, { foundationSlots: 6 }],
    ['columns', 8, { columns: 8 }],
    ['firstColumnFaceDown', 0, { firstColumnFaceDown: 0 }],
    ['drawPileMin', 5, { drawPile: { min: 5, max: Number.POSITIVE_INFINITY } }],
    ['recycles', 3, { recycles: { min: 3, max: 3 } }],
    ['mixing', 60, { mixing: 0.6 }],
    ['mixingTolerance', 20, { mixingTolerance: 0.2 }],
    ['minSolutionLength', 120, { minSolutionLength: 120 }],
    ['slack', 150, { slack: 1.5 }],
    ['drawChance', 25, { steering: { draw: 0.25 } }],
    ['locks', 3, { locks: { min: 3, max: 3 } }],
    ['maxKeysPerLock', 3, { keysPerLock: { min: 1, max: 3 } }],
  ])('maps %s to its config field', (setting, value, expected) => {
    expect(customConfig({ ...DEFAULT_CUSTOM_SETTINGS, [setting]: value })).toMatchObject(expected);
  });
});
