import { CustomGenerationTimedOutError } from '@/application/errors';
import {
  CUSTOM_SETTING_RANGES,
  type CustomSettingKey,
  type CustomSettings,
} from '@/domain/generation/custom-settings';
import { errorText } from '../i18n/error-text';
import type { Strings } from '../i18n/types';

export type CustomSettingRow = {
  readonly key: CustomSettingKey;
  readonly label: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  /** The value with its unit, such as "55%" or "3 slots". */
  readonly valueText: string;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
};

export type CustomSettingsViewModel = {
  readonly rows: readonly CustomSettingRow[];
  /** The name of the game in progress, which Generate would replace; `null` when there is none. */
  readonly inProgressName: string | null;
};

/** The settings in the order the screen lists them. */
export const CUSTOM_SETTING_KEYS: readonly CustomSettingKey[] = [
  'foundationSlots',
  'columns',
  'firstColumnFaceDown',
  'drawPileMin',
  'recycles',
  'mixing',
  'mixingTolerance',
  'minSolutionLength',
  'slack',
  'drawChance',
  'locks',
  'maxKeysPerLock',
];

/** The unit each setting's value is written with, as a key of the text table's `custom.value`. */
const UNIT_OF: Record<CustomSettingKey, keyof Strings['custom']['value']> = {
  foundationSlots: 'slots',
  columns: 'columns',
  firstColumnFaceDown: 'cards',
  drawPileMin: 'cards',
  recycles: 'recycles',
  mixing: 'percent',
  mixingTolerance: 'points',
  minSolutionLength: 'moves',
  slack: 'percent',
  drawChance: 'percent',
  locks: 'locks',
  maxKeysPerLock: 'keys',
};

/** The rows the Custom screen shows, and which of each row's steppers can still move. */
export function selectCustomSettingsViewModel(
  settings: CustomSettings,
  options: { readonly inProgressName: string | null },
  strings: Strings,
): CustomSettingsViewModel {
  return {
    rows: CUSTOM_SETTING_KEYS.map((key) => {
      const { min, max } = CUSTOM_SETTING_RANGES[key];
      const value = settings[key];
      return {
        key,
        label: strings.custom.labels[key],
        value,
        min,
        max,
        valueText: strings.custom.value[UNIT_OF[key]](value),
        canDecrement: value > min,
        canIncrement: value < max,
      };
    }),
    inProgressName: options.inProgressName,
  };
}

/** One step up (+1) or down (-1) for a setting, clamped to its range. Returns new settings. */
export function stepCustomSetting(
  settings: CustomSettings,
  key: CustomSettingKey,
  direction: 1 | -1,
): CustomSettings {
  const { min, max, step } = CUSTOM_SETTING_RANGES[key];
  const value = Math.min(max, Math.max(min, settings[key] + direction * step));
  return { ...settings, [key]: value };
}

/**
 * The text for a failed Custom generation, in the player's language. A search that ran out of time
 * names the check that missed most often, or says nothing about checks when none was missed. Any
 * other failure gets the text of `errorText`, never its own message.
 */
export function describeCustomGenerationError(cause: unknown, strings: Strings): string {
  if (cause instanceof CustomGenerationTimedOutError) {
    const seconds = cause.timeLimitMs / 1000;
    return cause.mostMissed === null
      ? strings.custom.timedOutNoCheck(seconds)
      : strings.custom.timedOut(seconds, strings.custom.checks[cause.mostMissed.check]);
  }
  return errorText(cause, strings);
}
