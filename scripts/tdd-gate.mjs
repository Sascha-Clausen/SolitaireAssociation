#!/usr/bin/env node
// Red-green-refactor phase gate. Proves each TDD phase with Jest instead of trusting a report.
//
//   node scripts/tdd-gate.mjs start --layer <domain|application|infrastructure|presentation> [--behavior "<text>"] [--change <test file>]...
//   node scripts/tdd-gate.mjs red [--change <test file>]...
//   node scripts/tdd-gate.mjs green | refactor
//   node scripts/tdd-gate.mjs status [--expect <start|red|green|refactor>]
//
// --change names a test file whose existing tests this cycle changes or removes, because the
// behavior they pin changes. Red may then turn those tests red or delete them; any other
// baseline test must stay green. Without --change, red only accepts new tests.
//
// State lives in .tdd/cycle.json (gitignored). Exit code 0 = PASS, 1 = FAIL.

import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const STATE_DIR = join(ROOT, '.tdd');
const STATE_FILE = join(STATE_DIR, 'cycle.json');
const RUN_FILE = join(STATE_DIR, 'last-run.json');
const LAYERS = ['domain', 'application', 'infrastructure', 'presentation', 'generation'];
const SHARED_HELPERS = [
  'tests/fixtures/',
  'tests/fakes/',
  'tests/setup.ts',
  'tests/components/test-utils.tsx',
];
const FOCUS_OR_SKIP =
  /\b(?:it|test|describe)\.(?:only|skip)\(|\bx(?:it|test|describe)\(|\bf(?:it|describe)\(/;
const isWindows = process.platform === 'win32';

// ---------- helpers ----------

const posix = (p) => p.split(sep).join('/');

function finish(phase, ok, reason, details = []) {
  console.log(`TDD GATE ${phase}: ${ok ? 'PASS' : 'FAIL'} - ${reason}`);
  for (const line of details) console.log(`  ${line}`);
  process.exit(ok ? 0 : 1);
}

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

function args(name) {
  return process.argv.flatMap((a, i) =>
    a === name && process.argv[i + 1] ? [process.argv[i + 1]] : [],
  );
}

// Validated --change files, as project-relative POSIX paths.
function changeArgs(phase) {
  const files = args('--change').map((f) => posix(relative(ROOT, join(ROOT, f))));
  const bad = files.filter((f) => !f.startsWith('tests/') || !existsSync(join(ROOT, f)));
  if (bad.length) finish(phase, false, '--change must name an existing file under tests/', bad);
  return files;
}

function loadState() {
  if (!existsSync(STATE_FILE)) return null;
  return JSON.parse(readFileSync(STATE_FILE, 'utf8'));
}

function saveState(state) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`);
}

function hashTree() {
  const hashes = {};
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else
        hashes[posix(relative(ROOT, full))] = createHash('sha1')
          .update(readFileSync(full))
          .digest('hex');
    }
  };
  walk(join(ROOT, 'src'));
  walk(join(ROOT, 'tests'));
  return hashes;
}

function changedFiles(before, after) {
  const files = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...files].filter((f) => before[f] !== after[f]).sort();
}

// The suite paths come from package.json, so AGENTS.md's table stays the single source of truth.
function suitePaths(script) {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const cmd = pkg.scripts?.[script];
  if (!cmd?.startsWith('jest')) throw new Error(`package.json has no jest script "${script}"`);
  return cmd.split(/\s+/).slice(1);
}

function run(cmd, args) {
  return spawnSync(cmd, args, {
    cwd: ROOT,
    encoding: 'utf8',
    shell: isWindows,
    maxBuffer: 64 * 1024 * 1024,
  });
}

// Runs Jest and returns { ok, tests: {id: status}, failures: [{id, message}], brokenSuites: [{file, message}] }.
function jest(paths) {
  mkdirSync(STATE_DIR, { recursive: true });
  run('npx', ['jest', ...paths, '--json', `--outputFile=${RUN_FILE}`, '--silent']);
  if (!existsSync(RUN_FILE))
    finish('jest', false, 'Jest wrote no JSON result; run the suite by hand to see why.');
  const result = JSON.parse(readFileSync(RUN_FILE, 'utf8'));
  const tests = {};
  const failures = [];
  const brokenSuites = [];
  for (const suite of result.testResults) {
    const file = posix(relative(ROOT, suite.name));
    if (suite.assertionResults.length === 0 && suite.status === 'failed') {
      brokenSuites.push({ file, message: suite.message ?? '' });
    }
    for (const t of suite.assertionResults) {
      const id = `${file} > ${t.fullName}`;
      tests[id] = t.status;
      if (t.status === 'failed') failures.push({ id, file, message: t.failureMessages.join('\n') });
    }
  }
  return { ok: result.success, tests, failures, brokenSuites };
}

function layerPaths(state, changed) {
  const paths = suitePaths(`test:${state.layer}`);
  const sharedChanged = changed.some((f) => SHARED_HELPERS.some((h) => f.startsWith(h)));
  return sharedChanged ? [...new Set([...paths, ...suitePaths('test:fast')])] : paths;
}

// Accepted red reasons, in the order they are checked.
function classifyFailure(message) {
  if (/Exceeded timeout/.test(message)) return { ok: false, kind: 'timeout (missing await?)' };
  if (/SyntaxError/.test(message)) return { ok: false, kind: 'syntax error in the test' };
  if (/ReferenceError/.test(message)) return { ok: false, kind: 'reference error in the test' };
  if (/is not a function|Cannot read properties of undefined|is not a constructor/.test(message)) {
    return { ok: true, kind: 'missing-export' };
  }
  if (/expect\(|Expected|Received/.test(message)) return { ok: true, kind: 'assertion' };
  return { ok: true, kind: 'thrown-error' };
}

function classifyBrokenSuite({ message }) {
  // jest-expo maps @/ through moduleNameMapper, which reports "Could not locate module @/x mapped as".
  const m = message.match(/(?:Cannot find module '|Could not locate module )(@\/[^'\s]+)/);
  if (!m) return { ok: false, kind: 'suite failed to run' };
  const base = join(ROOT, 'src', m[1].slice(2));
  const exists = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].some((ext) =>
    existsSync(base + ext),
  );
  return exists
    ? { ok: false, kind: `import of existing ${m[1]} failed` }
    : { ok: true, kind: 'missing-module' };
}

function snapshot(state, phase, extra = {}) {
  state.last = phase;
  state.snapshots[phase] = { at: new Date().toISOString(), hashes: hashTree(), ...extra };
  saveState(state);
}

// ---------- phases ----------

function start() {
  const layer = arg('--layer');
  if (!LAYERS.includes(layer))
    finish('start', false, `--layer must be one of ${LAYERS.join(', ')}`);
  const changes = changeArgs('start');
  const state = { behavior: arg('--behavior') ?? '', layer, changes, last: null, snapshots: {} };
  const res = jest(suitePaths(`test:${layer}`));
  if (!res.ok) {
    finish(
      'start',
      false,
      'baseline is not green; fix it before starting a cycle',
      res.failures.map((f) => f.id),
    );
  }
  const unknown = changes.filter(
    (f) => !Object.keys(res.tests).some((id) => id.startsWith(`${f} >`)),
  );
  if (unknown.length)
    finish('start', false, `--change files with no test in test:${layer}`, unknown);
  snapshot(state, 'start', { tests: res.tests, count: Object.keys(res.tests).length });
  finish('start', true, `${Object.keys(res.tests).length} tests green in test:${layer}`, [
    ...changes.map((f) => `existing tests may change: ${f}`),
  ]);
}

function red(state) {
  if (!['start', 'red'].includes(state.last))
    finish('red', false, `expected the last gate to be start, found ${state.last}`);
  state.changes = [...new Set([...(state.changes ?? []), ...changeArgs('red')])];
  const declared = (id) => state.changes.some((f) => id.startsWith(`${f} >`));
  const base = state.snapshots.start;
  const changed = changedFiles(base.hashes, hashTree());
  const srcChanged = changed.filter((f) => f.startsWith('src/'));
  if (srcChanged.length) finish('red', false, 'red may not change src/', srcChanged);
  if (!changed.some((f) => f.startsWith('tests/')))
    finish('red', false, 'no test file changed since start');

  const res = jest(layerPaths(state, changed));
  const problems = [];
  const newFailing = [];
  const removed = [];
  const undeclared = ' (to change it on purpose, name its file with --change)';
  const failureOf = Object.fromEntries(res.failures.map((f) => [f.id, f.message]));

  for (const [id, status] of Object.entries(base.tests)) {
    if (status !== 'passed') continue;
    if (!(id in res.tests)) {
      if (declared(id)) removed.push(id);
      else problems.push(`baseline test missing: ${id}${undeclared}`);
    } else if (res.tests[id] !== 'passed') {
      const c =
        id in failureOf ? classifyFailure(failureOf[id]) : { ok: false, kind: res.tests[id] };
      if (!declared(id)) problems.push(`baseline test now ${res.tests[id]}: ${id}${undeclared}`);
      else if (c.ok) newFailing.push({ id, kind: `changed, ${c.kind}` });
      else problems.push(`${c.kind}: ${id}`);
    }
  }
  for (const f of res.failures) {
    if (f.id in base.tests) continue; // already handled above
    const c = classifyFailure(f.message);
    if (c.ok) newFailing.push({ id: f.id, kind: c.kind });
    else problems.push(`${c.kind}: ${f.id}`);
  }
  for (const s of res.brokenSuites) {
    const c = classifyBrokenSuite(s);
    if (c.ok && changed.includes(s.file))
      newFailing.push({ id: `${s.file} (whole file)`, kind: c.kind, file: s.file });
    else problems.push(`${c.kind}: ${s.file}`);
  }
  if (problems.length) finish('red', false, 'the failure is not the right kind', problems);
  if (!newFailing.length)
    finish('red', false, 'no new or changed test fails; the behavior may already exist', [
      ...removed.map((id) => `removed: ${id}`),
    ]);

  snapshot(state, 'red', { tests: res.tests, newFailing, removed });
  finish('red', true, `${newFailing.length} failing, ${removed.length} removed`, [
    ...newFailing.map((t) => `[${t.kind}] ${t.id}`),
    ...removed.map((id) => `[removed] ${id}`),
  ]);
}

function green(state) {
  if (!['red', 'green'].includes(state.last))
    finish('green', false, `expected the last gate to be red, found ${state.last}`);
  const now = hashTree();
  const testsChanged = changedFiles(state.snapshots.red.hashes, now).filter((f) =>
    f.startsWith('tests/'),
  );
  if (testsChanged.length) finish('green', false, 'green may not change tests/', testsChanged);

  const changed = changedFiles(state.snapshots.start.hashes, now);
  const res = jest(layerPaths(state, changed));
  if (!res.ok)
    finish('green', false, 'tests still fail', [
      ...res.failures.map((f) => f.id),
      ...res.brokenSuites.map((s) => s.file),
    ]);
  const missing = state.snapshots.red.newFailing.filter((t) =>
    t.file
      ? !Object.keys(res.tests).some((id) => id.startsWith(`${t.file} >`))
      : res.tests[t.id] !== 'passed',
  );
  if (missing.length)
    finish(
      'green',
      false,
      'a red test did not run or pass',
      missing.map((t) => t.id),
    );

  const count = Object.keys(res.tests).length;
  snapshot(state, 'green', { tests: res.tests, count });
  finish('green', true, `${count} tests pass`);
}

function refactor(state) {
  if (!['start', 'green', 'refactor'].includes(state.last)) {
    finish(
      'refactor',
      false,
      `expected the last gate to be green (or start for a refactor-only cycle), found ${state.last}`,
    );
  }
  const reference = state.snapshots.green ?? state.snapshots.start;
  const changed = changedFiles(state.snapshots.start.hashes, hashTree());

  const marked = changed.filter(
    (f) =>
      f.startsWith('tests/') &&
      existsSync(join(ROOT, f)) &&
      FOCUS_OR_SKIP.test(readFileSync(join(ROOT, f), 'utf8')),
  );
  if (marked.length) finish('refactor', false, '.only/.skip/x*/f* markers found', marked);

  const res = jest(layerPaths(state, changed));
  if (!res.ok)
    finish('refactor', false, 'tests fail', [
      ...res.failures.map((f) => f.id),
      ...res.brokenSuites.map((s) => s.file),
    ]);
  const count = Object.keys(res.tests).length;
  if (count < reference.count)
    finish('refactor', false, `test count dropped from ${reference.count} to ${count}`);

  const tsc = run('npm', ['run', 'typecheck']);
  if (tsc.status !== 0)
    finish(
      'refactor',
      false,
      'typecheck fails',
      (tsc.stdout + tsc.stderr).trim().split('\n').slice(-15),
    );
  const lintTargets = changed.filter(
    (f) => existsSync(join(ROOT, f)) && /\.(ts|tsx|js|mjs)$/.test(f),
  );
  if (lintTargets.length) {
    const lint = run('npx', ['eslint', ...lintTargets]);
    if (lint.status !== 0)
      finish(
        'refactor',
        false,
        'eslint fails',
        (lint.stdout + lint.stderr).trim().split('\n').slice(-15),
      );
  }

  snapshot(state, 'refactor', { tests: res.tests, count });
  finish('refactor', true, `${count} tests pass, typecheck and lint clean`);
}

function status(state) {
  const expect = arg('--expect');
  const last = state.snapshots[state.last];
  const afterGate = changedFiles(last.hashes, hashTree());
  const cycle = changedFiles(state.snapshots.start.hashes, hashTree());
  const details = [
    `behavior: ${state.behavior}`,
    `layer: ${state.layer}`,
    `existing tests may change in: ${state.changes?.join(', ') || 'none'}`,
    `changed this cycle: ${cycle.join(', ') || 'none'}`,
  ];
  if (expect && state.last !== expect)
    finish('status', false, `last passed gate is ${state.last}, expected ${expect}`, details);
  if (afterGate.length)
    finish('status', false, `files changed after the ${state.last} gate ran`, [
      ...afterGate,
      ...details,
    ]);
  finish('status', true, `last passed gate: ${state.last}`, details);
}

// ---------- main ----------

const phase = process.argv[2];
if (phase === 'start') start();
const state = loadState();
if (!state)
  finish(
    phase ?? '?',
    false,
    'no cycle; run "node scripts/tdd-gate.mjs start --layer <layer>" first',
  );
({ red, green, refactor, status })[phase]?.(state) ??
  finish(phase ?? '?', false, 'usage: start | red | green | refactor | status');
