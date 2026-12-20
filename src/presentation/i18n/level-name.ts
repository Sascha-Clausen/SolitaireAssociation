import { parseGeneratedLevelId } from '@/domain/generation/generated-level-id';
import type { Strings } from './types';

/**
 * The name a level shows: its difficulty in the current language, read from the level ID
 * (`gen-<mode>-<seed>`). The level's own `name` is English domain data kept in the save; it is the
 * fallback only for an ID that is not a generated one, so an old save shows the current language too.
 */
export function levelDisplayName(levelId: string, levelName: string, strings: Strings): string {
  const parsed = parseGeneratedLevelId(levelId);
  return parsed === null ? levelName : strings.difficulty[parsed.mode];
}
