import { CustomGenerationTimedOutError } from '@/application/errors';
import { CUSTOM_TIME_LIMIT_MS } from '@/application/use-cases/create-custom-game';
import {
  CUSTOM_SETTING_RANGES,
  type CustomSettingKey,
  type CustomSettings,
} from '@/domain/generation/custom-settings';
import { strings } from '../strings';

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
];

const valueTextOf: Record<CustomSettingKey, (value: number) => string> = {
  foundationSlots: strings.custom.value.slots,
  columns: strings.custom.value.columns,
  firstColumnFaceDown: strings.custom.value.cards,
  drawPileMin: strings.custom.value.cards,
  recycles: strings.custom.value.recycles,
  mixing: strings.custom.value.percent,
  mixingTolerance: strings.custom.value.points,
  minSolutionLength: strings.custom.value.moves,
  slack: strings.custom.value.percent,
  drawChance: strings.custom.value.percent,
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
        label: strings.custom.labels[key],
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
    const seconds = CUSTOM_TIME_LIMIT_MS / 1000;
    if (cause.mostMissed === null) {
      return strings.custom.timedOutNoCheck(seconds);
    }
    return strings.custom.timedOut(
      seconds,
      strings.custom.checks[cause.mostMissed.check],
      cause.mostMissed.missed,
      cause.attempts,
    );
  }
  return cause instanceof Error ? cause.message : String(cause);
}
