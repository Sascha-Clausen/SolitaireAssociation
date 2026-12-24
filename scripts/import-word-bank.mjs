#!/usr/bin/env node
/**
 * Merges a levels text file into the word bank and prints a report. A dry run unless --write.
 *
 *   npm run import:word-bank -- <levels.txt> [--write] [--bank <word-bank.json>] [--report <file>]
 *
 * The merge runs in Jest (`scripts/import-word-bank.run.ts`) so the `@/` alias and TypeScript work
 * as in the tests; this wrapper writes the bank and formats it with Prettier. It is never part of
 * `npm test`. Rules: docs/generation.md section 8.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const USAGE =
  'Usage: npm run import:word-bank -- <levels.txt> [--write] [--bank <word-bank.json>] [--report <file>]';
const DEFAULT_BANK = 'src/infrastructure/data/word-bank.json';

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? undefined : args[index + 1];
};
const optionValues = new Set(['bank', 'report'].map(option).filter(Boolean));
const positional = args.filter((arg) => !arg.startsWith('--') && !optionValues.has(arg));

if (args.includes('--help')) {
  console.log(USAGE);
  process.exit(0);
}
if (positional.length !== 1) {
  console.error(USAGE);
  process.exit(2);
}

const txtPath = resolve(positional[0]);
const bankPath = resolve(option('bank') ?? DEFAULT_BANK);
for (const path of [txtPath, bankPath]) {
  if (!existsSync(path)) {
    console.error(`File not found: ${path}`);
    process.exit(2);
  }
}

const dir = mkdtempSync(join(tmpdir(), 'import-word-bank-'));
const out = join(dir, 'result.json');
const require = createRequire(import.meta.url);
const jest = join(dirname(require.resolve('jest/package.json')), 'bin', 'jest.js');

const run = spawnSync(
  process.execPath,
  [
    jest,
    '--testMatch',
    '**/scripts/import-word-bank.run.ts',
    '--coverage=false',
    '--runInBand',
    '--silent',
  ],
  {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, IMPORT_TXT: txtPath, IMPORT_BANK: bankPath, IMPORT_OUT: out },
  },
);

if (run.status !== 0 || !existsSync(out)) {
  rmSync(dir, { recursive: true, force: true });
  console.error('The import failed; see the Jest output above.');
  process.exit(run.status || 1);
}

const result = JSON.parse(readFileSync(out, 'utf8'));
rmSync(dir, { recursive: true, force: true });

console.log(result.text);
const reportPath = option('report');
if (reportPath) {
  writeFileSync(reportPath, `${result.text}\n`);
}

if (result.status !== 'merged') {
  process.exit(result.status === 'unreadable' ? 1 : 2);
}

if (!args.includes('--write')) {
  console.log('\nDry run: nothing written. Add --write to save the bank.');
  process.exit(0);
}

const prettier = await import('prettier');
// The repo's Prettier config, also for a bank outside the repo (--bank), so the output matches.
const config = (await prettier.resolveConfig(resolve(DEFAULT_BANK))) ?? {};
const json = await prettier.format(JSON.stringify(result.wordBank, null, 2), {
  ...config,
  filepath: bankPath,
});
const before = readFileSync(bankPath, 'utf8');

if (json === before) {
  console.log('\nThe bank already holds everything in this file; nothing written.');
} else {
  writeFileSync(bankPath, json);
  console.log(
    `\nWritten to ${bankPath}. Run npm run test:infrastructure and npm run test:generation next.`,
  );
}
