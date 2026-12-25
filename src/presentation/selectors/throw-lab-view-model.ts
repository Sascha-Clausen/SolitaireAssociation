import type { Strings } from '../i18n/types';
import { APP_OPTIONS, type AppOptions, type NumericOptionKey } from '../options/app-options';
import { UNIT_OF } from './options-view-model';

/** The values the Throw lab tunes, in the order of its sliders (`docs/game-rules.md` §12.4). */
export const THROW_LAB_KEYS = [
  'dragThrowSpeed',
  'dragThrowFlightMs',
  'dragThrowSpin',
  'dragTiltDegrees',
  'dragGhostScale',
  'dragLandingBounce',
] as const satisfies readonly NumericOptionKey[];

export type ThrowLabKey = (typeof THROW_LAB_KEYS)[number];

export type SliderRowViewModel = {
  readonly key: ThrowLabKey;
  readonly label: string;
  /** The value with its unit, as the Advanced settings write it. */
  readonly valueText: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
};

export function selectThrowLabViewModel(
  options: AppOptions,
  strings: Strings,
): readonly SliderRowViewModel[] {
  const text = strings.advancedSettings;
  return THROW_LAB_KEYS.map((key) => {
    const { min, max, step } = APP_OPTIONS[key];
    const value = options[key];
    return {
      key,
      label: text.labels[key],
      valueText: text.value[UNIT_OF[key]](value),
      value,
      min,
      max,
      step,
    };
  });
}

/** One line per value, to paste over the defaults in `presentation-options.ts`. */
export function throwLabSnippet(options: AppOptions): string {
  return THROW_LAB_KEYS.map((key) => `${key}: ${options[key]},`).join('\n');
}
