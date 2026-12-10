import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/**
 * Documentation budget.
 *
 * Every Markdown file an agent may read costs context. These limits keep the
 * docs honest: a phase plan is deleted at its gate, and its outcome moves to
 * `docs/history.md`. A new document must be registered here with a budget, so
 * size is a decision rather than an accident.
 */
const LINE_BUDGETS: Record<string, number> = {
  'AGENTS.md': 250,
  'README.md': 150,
  'docs/game-rules.md': 750,
  'docs/level-format.md': 600,
  'docs/architecture.md': 245,
  'docs/generation.md': 300,
  'docs/history.md': 200,
  'docs/ui.md': 250,
  'docs/category-completion-pulse-plan.md': 120,
};

/** Plans that may still exist because their phase gate is open. */
const OPEN_PHASE_PLANS = new Set<string>(['docs/category-completion-pulse-plan.md']);

const ROOT = process.cwd();
const MARKDOWN_LINK = /\]\(([^)\s]+)\)/g;
const BACKTICKED_DOC = /`(docs\/[^`]+\.md)`/g;
const SECTION_REFERENCE = /`(docs\/[^`]+\.md)`\s*§(\d+(?:\.\d+)*)/g;
const RUN_STATISTIC = /\b\d{2,4}\s+(?:tests|suites)\b/g;

function docFiles(): string[] {
  const docs = readdirSync(join(ROOT, 'docs'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `docs/${name}`);
  return ['AGENTS.md', 'README.md', ...docs];
}

function read(file: string): string {
  return readFileSync(join(ROOT, file), 'utf8');
}

function lineCount(file: string): number {
  return read(file).replace(/\n$/, '').split('\n').length;
}

describe('documentation', () => {
  const files = docFiles();

  it('keeps every document within its line budget', () => {
    const over = files.flatMap((file) => {
      const lines = lineCount(file);
      const budget = LINE_BUDGETS[file];
      if (budget === undefined) {
        return [`${file}: ${lines} lines, but no budget is registered in docs.test.ts`];
      }
      return lines > budget ? [`${file}: ${lines} lines, budget ${budget}`] : [];
    });

    expect(over).toEqual([]);
  });

  it('has no budget for a document that no longer exists', () => {
    const stale = Object.keys(LINE_BUDGETS).filter((file) => !existsSync(join(ROOT, file)));
    const unplanned = docFiles().filter(
      (file) => file.endsWith('-plan.md') && !OPEN_PHASE_PLANS.has(file),
    );

    expect([...stale, ...unplanned]).toEqual([]);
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
