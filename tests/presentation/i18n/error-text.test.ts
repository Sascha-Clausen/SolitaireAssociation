import { LevelGenerationFailedError, LevelNotFoundError } from '@/application/errors';
import { errorText } from '@/presentation/i18n/error-text';
import { de } from '@/presentation/i18n/strings-de';
import { en } from '@/presentation/i18n/strings-en';

describe('errorText', () => {
  it('names a failed generation by its difficulty in the language of the strings', () => {
    const error = new LevelGenerationFailedError('hard', 'NO_COMPATIBLE_CATEGORIES');
    expect(errorText(error, en)).toBe('Could not generate the Hard level.');
    expect(errorText(error, de)).toBe('Das Level „Schwer“ konnte nicht erstellt werden.');
  });

  it('says a missing level was not found', () => {
    expect(errorText(new LevelNotFoundError('gen-easy-1'), de)).toBe(de.errors.levelNotFound);
    expect(errorText(new LevelNotFoundError('gen-easy-1'), en)).toBe(en.errors.levelNotFound);
  });

  it('shows a general text for any other error, never its English message', () => {
    expect(errorText(new Error('storage exploded'), de)).toBe(de.errors.unexpected);
    expect(errorText('not even an error', en)).toBe(en.errors.unexpected);
  });
});
