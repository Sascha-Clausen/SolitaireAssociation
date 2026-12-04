import type { Difficulty } from './difficulty-config';

/** Every generated level ID starts with this; shipped level IDs never do. */
export const GENERATED_LEVEL_ID_PREFIX = 'gen-';

/** The ID of a generated level, `gen-<difficulty>-<seed>` (see `docs/level-format.md` §11). */
export function generatedLevelId(difficulty: Difficulty, seed: number): string {
  return `${GENERATED_LEVEL_ID_PREFIX}${difficulty}-${seed}`;
}

export function isGeneratedLevelId(id: string): boolean {
  return id.startsWith(GENERATED_LEVEL_ID_PREFIX);
}
