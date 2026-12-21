import { CustomGenerationTimedOutError } from '@/application/errors';
import {
  CUSTOM_SETTING_RANGES,
  type CustomSettingKey,
  type CustomSettings,
} from '@/domain/generation/custom-settings';
import { devStrings } from '../i18n/dev-strings';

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

const valueTextOf: Record<CustomSettingKey, (value: number) => string> = {
  foundationSlots: devStrings.custom.value.slots,
  columns: devStrings.custom.value.columns,
  firstColumnFaceDown: devStrings.custom.value.cards,
  drawPileMin: devStrings.custom.value.cards,
  recycles: devStrings.custom.value.recycles,
  mixing: devStrings.custom.value.percent,
  mixingTolerance: devStrings.custom.value.points,
  minSolutionLength: devStrings.custom.value.moves,
  slack: devStrings.custom.value.percent,
  drawChance: devStrings.custom.value.percent,
  locks: devStrings.custom.value.locks,
  maxKeysPerLock: devStrings.custom.value.keys,
};

/** The rows the Custom screen shows, and which of each row's steppers can still move. */
export function selectCustomSettingsViewModel(
  settings: CustomSettings,
  options: { readonly inProgressName: string | null },
): CustomSettingsViewModel {
  return {
    rows: CUSTOM_SETTING_KEYS.map((key) => {
      const { min, max } = CUSTOM_SETTING_RANGES[key];
      const value = settings[key];
      return {
        key,
        label: devStrings.custom.labels[key],
        value,
        min,
        max,
        valueText: valueTextOf[key](value),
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
 * The text for a failed Custom generation. A search that ran out of time names the check that
 * missed most often, or says nothing about checks when none was missed. Any other failure shows
 * its own message.
 */
export function describeCustomGenerationError(cause: unknown): string {
  if (cause instanceof CustomGenerationTimedOutError) {
    const seconds = cause.timeLimitMs / 1000;
    if (cause.mostMissed === null) {
      return devStrings.custom.timedOutNoCheck(seconds);
    }
    return devStrings.custom.timedOut(
      seconds,
      devStrings.custom.checks[cause.mostMissed.check],
      cause.mostMissed.missed,
      cause.attempts,
    );
  }
  return cause instanceof Error ? cause.message : String(cause);
}
