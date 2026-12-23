import { CustomGenerationTimedOutError } from '@/application/errors';
import {
  CUSTOM_SETTING_RANGES,
  DEFAULT_CUSTOM_SETTINGS,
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
  /** One line that explains the setting, or `null`. */
  readonly help: string | null;
};

export type CustomSettingSectionId = 'main' | 'finishing';

export type CustomSettingSection = {
  readonly id: CustomSettingSectionId;
  /** The heading, or `null` for the section without one. */
  readonly title: string | null;
  readonly rows: readonly CustomSettingRow[];
};

export type CustomSettingsViewModel = {
  readonly sections: readonly CustomSettingSection[];
  /** False while every setting has its starting value. */
  readonly canReset: boolean;
  /** The name of the game in progress, which Start game would replace; `null` when there is none. */
  readonly inProgressName: string | null;
};

/** The settings a player can picture, in the order the screen lists them. */
const MAIN_KEYS: readonly CustomSettingKey[] = [
  'foundationSlots',
  'columns',
  'firstColumnFaceDown',
  'drawPileMin',
  'recycles',
  'slack',
  'locks',
  'maxKeysPerLock',
];

/** The settings about how a level is built. Each one has a line of help. */
const FINISHING_KEYS = [
  'mixing',
  'mixingTolerance',
  'minSolutionLength',
  'drawChance',
] as const satisfies readonly CustomSettingKey[];

/** The unit each setting's value is written with, as a key of the text table's `custom.value`. */
const UNIT_OF: Record<CustomSettingKey, keyof Strings['custom']['value']> = {
  foundationSlots: 'slots',
  columns: 'columns',
  firstColumnFaceDown: 'cards',
  drawPileMin: 'cards',
  recycles: 'recycles',
  mixing: 'percent',
  mixingTolerance: 'plusMinusPercent',
  minSolutionLength: 'moves',
  slack: 'percent',
  drawChance: 'percent',
  locks: 'locks',
  maxKeysPerLock: 'keys',
};

function rowFor(
  settings: CustomSettings,
  key: CustomSettingKey,
  help: string | null,
  strings: Strings,
): CustomSettingRow {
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
    help,
  };
}

/** The sections the Custom screen shows, and which of each row's steppers can still move. */
export function selectCustomSettingsViewModel(
  settings: CustomSettings,
  options: { readonly inProgressName: string | null },
  strings: Strings,
): CustomSettingsViewModel {
  return {
    sections: [
      {
        id: 'main',
        title: null,
        rows: MAIN_KEYS.map((key) => rowFor(settings, key, null, strings)),
      },
      {
        id: 'finishing',
        title: strings.custom.finishingTitle,
        rows: FINISHING_KEYS.map((key) => rowFor(settings, key, strings.custom.help[key], strings)),
      },
    ],
    canReset: [...MAIN_KEYS, ...FINISHING_KEYS].some(
      (key) => settings[key] !== DEFAULT_CUSTOM_SETTINGS[key],
    ),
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
