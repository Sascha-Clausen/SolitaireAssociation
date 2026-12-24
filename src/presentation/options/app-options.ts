import {
  defaultsOf,
  isChoice,
  readOptions,
  setNumberOption,
  stepOption,
  type ChoiceOption,
  type OptionsOf,
} from '@/application/options/option-group';
import { CORE_OPTIONS } from '@/application/options/stored-options';
import { PRESENTATION_OPTIONS } from './presentation-options';

/** Every advanced setting (`docs/game-rules.md` §12.4), as the screens see them. */
export const APP_OPTIONS = { ...CORE_OPTIONS, ...PRESENTATION_OPTIONS };

export type AppOptions = OptionsOf<typeof APP_OPTIONS>;
export type AppOptionKey = keyof AppOptions;
export type ChoiceOptionKey = {
  [K in AppOptionKey]: (typeof APP_OPTIONS)[K] extends ChoiceOption ? K : never;
}[AppOptionKey];
export type NumericOptionKey = Exclude<AppOptionKey, ChoiceOptionKey>;

export function isChoiceKey(key: AppOptionKey): key is ChoiceOptionKey {
  return isChoice(APP_OPTIONS[key]);
}

/** A player who changes nothing gets these. */
export const DEFAULT_APP_OPTIONS: AppOptions = defaultsOf(APP_OPTIONS);

/** The store's value with the presentation's fields checked; fields of no option are dropped. */
export function readAppOptions(stored: unknown): AppOptions {
  return readOptions(APP_OPTIONS, stored);
}

export function stepAppOption(
  options: AppOptions,
  key: AppOptionKey,
  direction: 1 | -1,
): AppOptions {
  return stepOption(APP_OPTIONS, options, key, direction);
}

export function setAppOption(
  options: AppOptions,
  key: NumericOptionKey,
  value: number,
): AppOptions {
  return setNumberOption(APP_OPTIONS, options, key, value);
}
