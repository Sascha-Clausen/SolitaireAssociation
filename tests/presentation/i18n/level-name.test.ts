import { levelDisplayName } from '@/presentation/i18n/level-name';
import { de } from '@/presentation/i18n/strings-de';
import { en } from '@/presentation/i18n/strings-en';

describe('levelDisplayName', () => {
  it('shows the difficulty named by the level ID in the language of the strings', () => {
    expect(levelDisplayName('gen-easy-7', 'Easy', en)).toBe('Easy');
    expect(levelDisplayName('gen-easy-7', 'Easy', de)).toBe('Leicht');
    expect(levelDisplayName('gen-medium-1', 'Medium', de)).toBe('Mittel');
    expect(levelDisplayName('gen-hard-9', 'Hard', de)).toBe('Schwer');
    expect(levelDisplayName('gen-custom-3', 'Custom', de)).toBe('Eigenes Spiel');
  });

  it('keeps the level name for an ID that is not a generated one', () => {
    expect(levelDisplayName('level-001', 'First Bloom', de)).toBe('First Bloom');
  });
});
