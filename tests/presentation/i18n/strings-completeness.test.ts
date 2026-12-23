import { de } from '@/presentation/i18n/strings-de';
import { en } from '@/presentation/i18n/strings-en';

type Tree = { readonly [key: string]: unknown };

const isTree = (value: unknown): value is Tree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every path of a table's leaves (strings and functions); an array's items are `[index]`. */
function leafPaths(node: unknown, path = ''): string[] {
  if (Array.isArray(node)) {
    return node.flatMap((item, index) => leafPaths(item, `${path}[${index}]`));
  }
  if (isTree(node)) {
    return Object.entries(node).flatMap(([key, child]) =>
      leafPaths(child, path === '' ? key : `${path}.${key}`),
    );
  }
  return [path];
}

function valueAt(root: unknown, path: string): unknown {
  return path
    .split(/\.|\[|\]/)
    .filter((part) => part !== '')
    .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], root);
}

/** Sample arguments for every function in the tables: counts, names and amounts. */
const SAMPLES: readonly (readonly unknown[])[] = [
  ['Name'],
  ['Name', 'Kategorie'],
  [1],
  [5],
  [1, 3],
  [0, 1],
  [3, 4],
];

describe('the German strings against the English ones', () => {
  it('has every key of English and no extra key', () => {
    expect(leafPaths(de).sort()).toEqual(leafPaths(en).sort());
  });

  it.each(leafPaths(en))('%s is a non-empty string, or a function of the same arity', (path) => {
    const english = valueAt(en, path);
    const german = valueAt(de, path);

    if (typeof english === 'function') {
      expect(typeof german).toBe('function');
      expect((german as (...args: unknown[]) => unknown).length).toBe(english.length);
      // The unit texts format a number (`toFixed`), so they are never given a name.
      const samples = path.includes('.value.') ? [[5]] : SAMPLES;
      const call = samples.find((args) => args.length === english.length) as readonly unknown[];
      const result = (german as (...args: unknown[]) => unknown)(...call);
      expect(typeof result).toBe('string');
      expect((result as string).trim()).not.toBe('');
    } else {
      expect(typeof german).toBe('string');
      expect((german as string).trim()).not.toBe('');
    }
  });

  it('names no card color in the rules, because every theme colors the cards itself', () => {
    expect(JSON.stringify([en.rules, de.rules])).not.toMatch(/yellow|gold|gelb/i);
  });

  it('has as many rules sections as English, with the same count of difficulty names', () => {
    expect(de.rules.sections).toHaveLength(en.rules.sections.length);
    expect(Object.keys(de.difficulty)).toEqual(Object.keys(en.difficulty));
  });

  it('labels each language in its own language in both tables', () => {
    expect(en.settings.language.choices).toEqual({ de: 'Deutsch', en: 'English' });
    expect(de.settings.language.choices).toEqual({ de: 'Deutsch', en: 'English' });
  });

  it('writes the German plural for one and for several', () => {
    expect(de.game.categories(1, 3)).toBe('1 / 3 Kategorien');
    expect(de.game.categories(1, 1)).toBe('1 / 1 Kategorie');
  });
});
