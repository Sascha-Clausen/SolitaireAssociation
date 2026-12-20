import droidSansBold from '@/assets/fonts/droid-sans-bold.typeface.json';
import germanWordBank from '@/infrastructure/data/word-bank-de.json';
import englishWordBank from '@/infrastructure/data/word-bank.json';

// The 3D board draws words from a bundled typeface subset; a missing letter is drawn as "?".
describe.each([
  ['English', englishWordBank],
  ['German', germanWordBank],
])('the 3D board typeface for the %s bank', (_name, bank) => {
  it('has a glyph for every character of every word and category name', () => {
    const glyphs = droidSansBold.glyphs as Record<string, unknown>;
    const labels = bank.categories.flatMap((category) => [category.name, ...category.words]);
    const missing = new Set(
      labels.flatMap((label) =>
        [...label].filter((character) => character !== ' ' && !(character in glyphs)),
      ),
    );

    expect([...missing]).toEqual([]);
  });
});
