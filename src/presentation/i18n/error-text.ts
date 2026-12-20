import { LevelGenerationFailedError, LevelNotFoundError } from '@/application/errors';
import type { Strings } from './types';

/**
 * The text a player sees for a failure, in the current language. The application's error messages
 * are English and meant for developers, so the presentation never shows them: a known error gets
 * its own text, any other a general one.
 */
export function errorText(cause: unknown, strings: Strings): string {
  if (cause instanceof LevelGenerationFailedError) {
    return strings.errors.generationFailed(strings.difficulty[cause.difficulty]);
  }
  if (cause instanceof LevelNotFoundError) {
    return strings.errors.levelNotFound;
  }
  return strings.errors.unexpected;
}
