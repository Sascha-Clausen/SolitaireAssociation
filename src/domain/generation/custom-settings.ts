import type { DifficultyConfig } from './difficulty-config';

/**
 * The twelve values of the Custom generator (`docs/generation.md` §2.1). They are whole numbers: a
 * percentage is stored as percent (55 is 55%), and `customConfig` converts it to a fraction.
 */
export type CustomSettings = {
  readonly foundationSlots: number;
  readonly columns: number;
  readonly firstColumnFaceDown: number;
  /** The fewest cards in the draw pile. */
  readonly drawPileMin: number;
  /** The exact number of `RECYCLE_WASTE` actions in the solution. */
  readonly recycles: number;
  /** Target share of mixed adjacent tableau pairs, in percent. */
  readonly mixing: number;
  /** Mixing window, in percentage points either side of `mixing`. */
  readonly mixingTolerance: number;
  readonly minSolutionLength: number;
  /** Slack over the solution length, in percent. */
  readonly slack: number;
  /** Chance that a construction step draws, in percent. */
  readonly drawChance: number;
  /** How many locks the level has. */
  readonly locks: number;
  /** The most keys one lock has; each lock draws from 1 up to this. */
  readonly maxKeysPerLock: number;
};

export type CustomSettingKey = keyof CustomSettings;

/** The range, step and starting value of one setting. */
export type CustomSettingRange = {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly start: number;
};

export const CUSTOM_SETTING_RANGES: Readonly<Record<CustomSettingKey, CustomSettingRange>> = {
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

/**
 * Whether `value` holds every setting as a whole number inside its range and on its step. Keys
 * outside the twelve settings are ignored.
 */
export function isValidCustomSettings(value: unknown): value is CustomSettings {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const settings = value as Partial<Record<CustomSettingKey, unknown>>;
  return (Object.keys(CUSTOM_SETTING_RANGES) as CustomSettingKey[]).every((key) => {
    const { min, max, step } = CUSTOM_SETTING_RANGES[key];
    const setting = settings[key];
    return (
      typeof setting === 'number' &&
      Number.isInteger(setting) &&
      setting >= min &&
      setting <= max &&
      (setting - min) % step === 0
    );
  });
}

export const DEFAULT_CUSTOM_SETTINGS: CustomSettings = {
  foundationSlots: CUSTOM_SETTING_RANGES.foundationSlots.start,
  columns: CUSTOM_SETTING_RANGES.columns.start,
  firstColumnFaceDown: CUSTOM_SETTING_RANGES.firstColumnFaceDown.start,
  drawPileMin: CUSTOM_SETTING_RANGES.drawPileMin.start,
  recycles: CUSTOM_SETTING_RANGES.recycles.start,
  mixing: CUSTOM_SETTING_RANGES.mixing.start,
  mixingTolerance: CUSTOM_SETTING_RANGES.mixingTolerance.start,
  minSolutionLength: CUSTOM_SETTING_RANGES.minSolutionLength.start,
  slack: CUSTOM_SETTING_RANGES.slack.start,
  drawChance: CUSTOM_SETTING_RANGES.drawChance.start,
  locks: CUSTOM_SETTING_RANGES.locks.start,
  maxKeysPerLock: CUSTOM_SETTING_RANGES.maxKeysPerLock.start,
};

/** The generator config of a custom level, named Custom. Percentages become fractions. */
export function customConfig(settings: CustomSettings): DifficultyConfig {
  return {
    name: 'Custom',
    wordsPerCategory: { min: 3, max: 9 },
    maxWordRating: 3,
    foundationSlots: settings.foundationSlots,
    columns: settings.columns,
    firstColumnFaceDown: settings.firstColumnFaceDown,
    drawPile: { min: settings.drawPileMin, max: Number.POSITIVE_INFINITY },
    recycles: { min: settings.recycles, max: settings.recycles },
    mixing: settings.mixing / 100,
    mixingTolerance: settings.mixingTolerance / 100,
    slack: settings.slack / 100,
    maxExtraMoves: 0,
    minSolutionLength: settings.minSolutionLength,
    locks: { min: settings.locks, max: settings.locks },
    keysPerLock: { min: 1, max: settings.maxKeysPerLock },
    steering: { draw: settings.drawChance / 100 },
  };
}
