#!/usr/bin/env node
/**
 * Measures solver-based level selection over many requests and prints a report.
 *
 *   npm run measure:selection -- [--requests 50] [--difficulty easy,hard,custom] [--json report.json]
 *
 * `custom` measures the Custom starting settings (`DEFAULT_CUSTOM_SETTINGS`).
 *
 * The measurement runs in Jest (`scripts/measure-selection.measure.ts`) so the `@/` alias and
 * TypeScript work as in the tests. It is never part of `npm test`.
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
    'Usage: npm run measure:selection -- [--requests N] [--difficulty easy,medium,hard,custom] [--json FILE]',
  );
  process.exit(0);
}

const requests = option('requests') ?? '50';
if (!/^[1-9]\d*$/.test(requests)) {
  console.error(`--requests must be a positive whole number, got "${requests}".`);
  process.exit(2);
}
const difficulties = option('difficulty') ?? '';
const unknown = difficulties
  .split(',')
  .filter((d) => d && !['easy', 'medium', 'hard', 'custom'].includes(d));
if (unknown.length > 0) {
  console.error(`Unknown difficulty: ${unknown.join(', ')}. Use easy, medium, hard or custom.`);
  process.exit(2);
}

const dir = mkdtempSync(join(tmpdir(), 'measure-selection-'));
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
    '**/scripts/measure-selection.measure.ts',
    '--coverage=false',
    '--runInBand',
    '--silent',
  ],
  {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      MEASURE_REQUESTS: requests,
      MEASURE_DIFFICULTIES: difficulties,
      MEASURE_OUT: out,
    },
  },
);

if (run.status !== 0 || !existsSync(out)) {
  rmSync(dir, { recursive: true, force: true });
  console.error('The measurement failed; see the Jest output above.');
  process.exit(run.status || 1);
}

console.log(JSON.parse(readFileSync(out, 'utf8')).text);
const json = option('json');
if (json) {
  copyFileSync(out, json);
  console.log(`\nJSON written to ${json}`);
}
rmSync(dir, { recursive: true, force: true });
