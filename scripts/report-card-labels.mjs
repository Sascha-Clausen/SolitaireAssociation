#!/usr/bin/env node
/**
 * Reports which card words and category names display broken on an Android phone: a word that
 * breaks inside itself, or a label cut off because it needs more lines than the card allows.
 *
 *   npm run report:card-labels -- [--font-scale 1.15] [--phones 320-480] [--columns 3-8] [--json report.json]
 *
 * Defaults: font scale 1 (the details; the summary always shows 100%, 115% and 130%), phones
 * 360-480 points wide, the column counts of Easy, Medium and Hard.
 *
 * It only reports: it exits 0 whatever it finds, and it is never part of `npm test`. The report
 * runs in Jest (`scripts/report-card-labels.measure.ts`) so the `@/` alias and TypeScript work
 * as in the tests.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? undefined : args[index + 1];
};

if (args.includes('--help')) {
  console.log(
    'Usage: npm run report:card-labels -- [--font-scale 1.15] [--phones 320-480] [--columns 3-8] [--json FILE]',
  );
  process.exit(0);
}

const fontScale = option('font-scale') ?? '1';
if (!/^\d+(\.\d+)?$/.test(fontScale) || Number(fontScale) <= 0) {
  console.error(`--font-scale must be a positive number such as 1.15, got "${fontScale}".`);
  process.exit(2);
}
for (const name of ['phones', 'columns']) {
  const value = option(name);
  if (value !== undefined && !/^\d+(-\d+)?$/.test(value)) {
    console.error(`--${name} must be a number or a range such as 360-480, got "${value}".`);
    process.exit(2);
  }
}

const dir = mkdtempSync(join(tmpdir(), 'report-card-labels-'));
const out = join(dir, 'report.json');
const jest = join(
  dirname(createRequire(import.meta.url).resolve('jest/package.json')),
  'bin',
  'jest.js',
);

const run = spawnSync(
  process.execPath,
  [
    jest,
    '--testMatch',
    '**/scripts/report-card-labels.measure.ts',
    '--coverage=false',
    '--runInBand',
    '--silent',
  ],
  {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      REPORT_FONT_SCALE: fontScale,
      REPORT_PHONES: option('phones') ?? '',
      REPORT_COLUMNS: option('columns') ?? '',
      REPORT_OUT: out,
    },
  },
);

if (run.status !== 0 || !existsSync(out)) {
  rmSync(dir, { recursive: true, force: true });
  console.error('The report could not run; see the Jest output above.');
  process.exit(run.status || 1);
}

console.log(JSON.parse(readFileSync(out, 'utf8')).text);
const json = option('json');
if (json) {
  copyFileSync(out, json);
  console.log(`\nJSON written to ${json}`);
}
rmSync(dir, { recursive: true, force: true });
