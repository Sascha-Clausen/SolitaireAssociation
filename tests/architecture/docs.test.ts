import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

/**
 * Documentation budget.
 *
 * Every Markdown file an agent may read costs context. The rule docs describe
 * the current state; a decision and its reason live in one ADR under
 * `docs/adr/`. A new document must be registered here with a budget, so size is
 * a decision rather than an accident. Every ADR shares ADR_BUDGET. Plans are not
 * kept in the repository: they live in a SOL ticket the user asked for, or in the
 * conversation, so no `-plan.md` file may exist anywhere in it. Budgets count
 * words, because words cost context and a line can grow without end.
 */
const ADR_INDEX = 'docs/adr/README.md';
const ADR_BUDGET = 700;

const WORD_BUDGETS: Record<string, number> = {
  'AGENTS.md': 2800,
  'README.md': 550,
  [ADR_INDEX]: 1600,
  'docs/architecture.md': 850,
  'docs/game-rules.md': 10000,
  'docs/level-format.md': 3700,
  'docs/generation.md': 3800,
  'docs/ui.md': 6000,
};

function budgetOf(file: string): number | undefined {
  if (file.startsWith('docs/adr/') && file !== ADR_INDEX) {
    return ADR_BUDGET;
  }
  return WORD_BUDGETS[file];
}

const ROOT = process.cwd();
const MARKDOWN_LINK = /\]\(([^)\s]+)\)/g;
const BACKTICKED_DOC = /`(docs\/[^`]+\.md)`/g;
const SECTION_REFERENCE = /`(docs\/[^`]+\.md)`\s*§(\d+(?:\.\d+)*)/g;
const RUN_STATISTIC = /\b\d{2,4}\s+(?:tests|suites)\b/g;
const ADR_NAME = /^\d{4}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const ADR_INDEX_ROW = /^\| \[\d{4}\]\(([^)\s]+)\) \|/gm;
const SKIPPED_DIRS = new Set([
  'node_modules',
  '.git',
  '.expo',
  'coverage',
  'dist',
  'android',
  'ios',
]);

function markdownIn(dir: string): string[] {
  return readdirSync(join(ROOT, dir))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `${dir}/${name}`);
}

function docFiles(): string[] {
  return ['AGENTS.md', 'README.md', ...markdownIn('docs'), ...markdownIn('docs/adr')];
}

function planFiles(dir = ''): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = dir === '' ? entry.name : `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      return SKIPPED_DIRS.has(entry.name) ? [] : planFiles(path);
    }
    return entry.name.endsWith('-plan.md') ? [path] : [];
  });
}

function adrFiles(): string[] {
  return docFiles().filter((file) => file.startsWith('docs/adr/') && file !== ADR_INDEX);
}

function read(file: string): string {
  return readFileSync(join(ROOT, file), 'utf8');
}

function wordCount(file: string): number {
  return read(file).split(/\s+/).filter(Boolean).length;
}

/** Every version AGENTS.md states for a package, by the name it uses there. */
function documentedVersions(name: string): string[] {
  const pattern = new RegExp(`(?<![\\w-])${name} (\\d+(?:\\.\\d+)*)`, 'g');
  return [...read('AGENTS.md').matchAll(pattern)].map((match) => match[1]!);
}

describe('documentation', () => {
  const files = docFiles();

  it('keeps every document within its word budget', () => {
    const over = files.flatMap((file) => {
      const words = wordCount(file);
      const budget = budgetOf(file);
      if (budget === undefined) {
        return [`${file}: ${words} words, but no budget is registered in docs.test.ts`];
      }
      return words > budget ? [`${file}: ${words} words, budget ${budget}`] : [];
    });

    expect(over).toEqual([]);
  });

  it('has no budget for a document that no longer exists', () => {
    const stale = Object.keys(WORD_BUDGETS).filter((file) => !existsSync(join(ROOT, file)));

    expect(stale).toEqual([]);
  });

  it.each([
    ['Expo SDK', 'expo'],
    ['React Native', 'react-native'],
    ['React', 'react'],
    ['Expo Router', 'expo-router'],
    ['TypeScript', 'typescript'],
    ['Jest', 'jest'],
    ['`jest-expo`', 'jest-expo'],
    ['RNTL', '@testing-library/react-native'],
  ])('states the version of %s that package.json has', (name, packageName) => {
    const { dependencies, devDependencies } = JSON.parse(read('package.json'));
    const range: string = { ...dependencies, ...devDependencies }[packageName];
    const installed = range.replace(/^[~^]/, '');
    const documented = documentedVersions(name);

    expect(documented).not.toEqual([]);
    // "0.88" fits 0.88.2, but not 0.8.8 or 0.880.
    expect(documented.filter((version) => !`${installed}.`.startsWith(`${version}.`))).toEqual([]);
  });

  it('keeps no plan files in the repository', () => {
    const plans = planFiles();

    expect(plans).toEqual([]);
  });

  it('names every ADR NNNN-title.md', () => {
    const misnamed = adrFiles().filter((file) => !ADR_NAME.test(basename(file)));

    expect(misnamed).toEqual([]);
  });

  it('lists every ADR in the index', () => {
    const listed = new Set([...read(ADR_INDEX).matchAll(ADR_INDEX_ROW)].map((match) => match[1]));
    const unlisted = adrFiles().filter((file) => !listed.has(basename(file)));

    expect(unlisted).toEqual([]);
  });

  it('resolves every relative Markdown link', () => {
    const broken = files.flatMap((file) => {
      const source = read(file);
      const targets = [...source.matchAll(MARKDOWN_LINK)].map((match) => match[1]);
      return targets
        .filter((target) => target.endsWith('.md') && !target.startsWith('http'))
        .filter((target) => !existsSync(resolve(dirname(join(ROOT, file)), target)))
        .map((target) => `${file} -> ${target}`);
    });

    expect(broken).toEqual([]);
  });

  it('resolves every backticked document path', () => {
    const broken = files.flatMap((file) => {
      const source = read(file);
      return [...source.matchAll(BACKTICKED_DOC)]
        .map((match) => match[1])
        .filter((target) => !existsSync(join(ROOT, target)))
        .map((target) => `${file} -> ${target}`);
    });

    expect(broken).toEqual([]);
  });

  it('resolves every section cross-reference', () => {
    const broken = files.flatMap((file) => {
      const source = read(file);
      return [...source.matchAll(SECTION_REFERENCE)]
        .filter((match) => existsSync(join(ROOT, match[1])))
        .filter((match) => {
          const heading = new RegExp(`^#{2,4} ${match[2].replace(/\./g, '\\.')}(?:\\.|\\s|$)`, 'm');
          return !heading.test(read(match[1]));
        })
        .map((match) => `${file} -> ${match[1]} §${match[2]}`);
    });

    expect(broken).toEqual([]);
  });

  it('does not hard-code test or suite counts', () => {
    const offenders = files.flatMap((file) => {
      const source = read(file);
      return [...source.matchAll(RUN_STATISTIC)].map((match) => `${file}: "${match[0]}"`);
    });

    expect(offenders).toEqual([]);
  });
});
