import { GAMEPLAY_OPTIONS } from './gameplay-options';
import { GENERATION_OPTIONS } from './generation-options';
import { defaultsOf, readOptions, recordOf, type OptionsOf } from './option-group';

/** The options the application reads itself. */
export const CORE_OPTIONS = { ...GENERATION_OPTIONS, ...GAMEPLAY_OPTIONS };

export type CoreOptions = OptionsOf<typeof CORE_OPTIONS>;

export const DEFAULT_CORE_OPTIONS: CoreOptions = defaultsOf(CORE_OPTIONS);

/**
 * What the options store holds and saves: the application's own options, checked, and beside them
 * the fields of the presentation, unchecked. Only the presentation knows those
 * (`src/presentation/options/app-options.ts`); the application carries them along.
 */
export type StoredOptions = CoreOptions & { readonly [presentationOption: string]: unknown };

/** Reads a saved entry: an invalid field of the application takes its default, the rest is kept. */
export function readStoredOptions(raw: unknown): StoredOptions {
  return { ...recordOf(raw), ...readOptions(CORE_OPTIONS, raw) };
}
