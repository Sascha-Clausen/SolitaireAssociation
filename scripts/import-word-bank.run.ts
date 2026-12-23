/**
 * Merges a levels text file into a word bank. Run it with `npm run import:word-bank`, never
 * directly: `scripts/import-word-bank.mjs` passes the file paths in environment variables, prints
 * the report and writes the bank. It runs in Jest so the `@/` alias and TypeScript work as in the
 * tests, and it is never part of `npm test`. Rules: `docs/generation.md` §8.
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { validateWordBank, type Language } from '@/domain/generation/word-bank';
import {
  mergeWordBank,
  parseLevelsText,
  type WordBankImportReport,
} from '@/domain/generation/word-bank-import';

/** What the wrapper reads back: the report text, and the merged bank when it may be written. */
export type ImportResult =
  | { readonly status: 'merged'; readonly text: string; readonly wordBank: unknown }
  | { readonly status: 'unreadable' | 'invalid'; readonly text: string };

test('import the levels file into the word bank', () => {
  const txtPath = process.env.IMPORT_TXT;
  const bankPath = process.env.IMPORT_BANK;
  const outPath = process.env.IMPORT_OUT;
  if (!txtPath || !bankPath || !outPath) {
    throw new Error('Run this through `npm run import:word-bank`.');
  }

  const result = importLevelsFile(
    readFileSync(txtPath, 'utf8'),
    JSON.parse(readFileSync(bankPath, 'utf8')),
  );
  writeFileSync(outPath, JSON.stringify(result));
});

function importLevelsFile(text: string, rawBank: unknown): ImportResult {
  const bank = validateWordBank(rawBank);
  if (!bank.ok) {
    return {
      status: 'invalid',
      text: issueText('The current word bank is invalid; fix it first:', bank.issues),
    };
  }

  const parsed = parseLevelsText(text);
  if (!parsed.ok) {
    return {
      status: 'unreadable',
      text: [
        'The levels file has lines that are neither a level heading nor a category line:',
        ...parsed.errors.map(({ line, text: content }) => `  line ${line}: ${content}`),
      ].join('\n'),
    };
  }

  const { wordBank, report } = mergeWordBank(bank.wordBank, parsed.categories);
  const merged = validateWordBank(wordBank);
  if (!merged.ok) {
    return {
      status: 'invalid',
      text: `${reportText(report, wordBank.language)}\n\n${issueText('The merged bank would be invalid; nothing can be written:', merged.issues)}`,
    };
  }

  return { status: 'merged', text: reportText(report, wordBank.language), wordBank };
}

function issueText(
  title: string,
  issues: readonly { readonly path: string; readonly message: string }[],
): string {
  return [title, ...issues.map(({ path, message }) => `  ${path}: ${message}`)].join('\n');
}

function reportText(report: WordBankImportReport, language: Language): string {
  const {
    newCategories,
    extendedCategories,
    skippedWords,
    droppedCategories,
    suggestedNeverTogether,
  } = report;
  const addedWords =
    newCategories.reduce((sum, category) => sum + category.words.length, 0) +
    extendedCategories.reduce((sum, category) => sum + category.added.length, 0);

  return [
    `Word bank import: ${newCategories.length} new categories, ${extendedCategories.length} extended, ${addedWords} words added, ${skippedWords.length} words skipped, ${droppedCategories.length} categories left out.`,
    section(
      'New categories',
      newCategories.map(({ id, name, words }) => `${name} (${id}): ${words.join(', ')}`),
    ),
    section(
      'Extended categories',
      extendedCategories.map(({ id, name, added }) => `${name} (${id}): + ${added.join(', ')}`),
    ),
    section(
      'Skipped words',
      skippedWords.map(({ category, word, reason, owner }) =>
        reason === 'duplicate'
          ? `${category}: "${word}" is already in ${owner}`
          : `${category}: "${word}" is not plain ${language === 'de' ? 'German' : 'English'} (letters, one or two words)`,
      ),
    ),
    section(
      'Left out (fewer than 3 words)',
      droppedCategories.map(({ name, words }) => `${name}: ${words.join(', ') || '(no words)'}`),
    ),
    section(
      'Suggested neverTogether pairs (not added)',
      suggestedNeverTogether.map(([a, b]) => `["${a}", "${b}"]`),
    ),
  ]
    .filter((part) => part !== '')
    .join('\n\n');
}

function section(title: string, lines: readonly string[]): string {
  return lines.length === 0
    ? ''
    : [`${title} (${lines.length}):`, ...lines.map((line) => `  ${line}`)].join('\n');
}
