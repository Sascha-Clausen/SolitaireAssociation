import { DIFFICULTIES, type Difficulty } from './difficulty-config';

/** Every generated level ID starts with this; shipped level IDs never do. */
export const GENERATED_LEVEL_ID_PREFIX = 'gen-';

/** Seeds are unsigned 32-bit integers; this is the largest. */
export const MAX_SEED = 2 ** 32 - 1;

/** How a generated level is built: a preset difficulty, or `custom` for the Custom settings. */
export type GeneratedMode = Difficulty | 'custom';

export const GENERATED_MODES: readonly GeneratedMode[] = [...DIFFICULTIES, 'custom'];

/** The mode, then the seed in decimal without leading zeros. */
const GENERATED_LEVEL_ID_PATTERN = new RegExp(
  `^${GENERATED_LEVEL_ID_PREFIX}([a-z]+)-(0|[1-9][0-9]*)$`,
);

/** The ID of a generated level, `gen-<mode>-<seed>` (see `docs/level-format.md` §11). */
export function generatedLevelId(mode: GeneratedMode, seed: number): string {
  return `${GENERATED_LEVEL_ID_PREFIX}${mode}-${seed}`;
}

export function isGeneratedLevelId(id: string): boolean {
  return id.startsWith(GENERATED_LEVEL_ID_PREFIX);
}

/** Reads back an ID in the exact form `generatedLevelId` writes; `null` for any other string. */
export function parseGeneratedLevelId(
  id: string,
): { readonly mode: GeneratedMode; readonly seed: number } | null {
  const [, name, digits] = GENERATED_LEVEL_ID_PATTERN.exec(id) ?? [];
  const mode = GENERATED_MODES.find((known) => known === name);
  const seed = Number(digits);

  return mode === undefined || seed > MAX_SEED ? null : { mode, seed };
}
