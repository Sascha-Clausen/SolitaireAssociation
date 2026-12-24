import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * What CI and the npm scripts promise to cover (ADR-0044, ADR-0054).
 */
const ROOT = process.cwd();
const WORKFLOW_DIR = join(ROOT, '.github', 'workflows');
const UI_TESTS = 'tests/presentation/ui/';
const SWEEPS = 'tests/sweeps/';

const workflows = readdirSync(WORKFLOW_DIR)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => readFileSync(join(WORKFLOW_DIR, name), 'utf8'));

/** The values of every `key:` in every workflow, without trailing comments. */
function workflowValues(key: string): string[] {
  const pattern = new RegExp(`^\\s*(?:-\\s+)?${key}:\\s*([^\\s#]+)`, 'gm');
  return workflows.flatMap((text) => [...text.matchAll(pattern)].map((match) => match[1]!));
}

const ci = readFileSync(join(WORKFLOW_DIR, 'ci.yml'), 'utf8');

/** The test files Jest selects for these arguments, as paths from the root with forward slashes. */
function listTests(args: readonly string[]): string[] {
  const jest = join(ROOT, 'node_modules', 'jest', 'bin', 'jest.js');
  // Throws with Jest's own error output when Jest rejects the arguments.
  const output = execFileSync(process.execPath, [jest, ...args, '--listTests', '--json'], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: 'pipe',
  });
  const files: string[] = JSON.parse(output);
  return files.map((file) => file.slice(ROOT.length + 1).replace(/\\/g, '/')).sort();
}

describe('checks', () => {
  it('runs every test outside the UI folder in the fast script', () => {
    const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    const [command, ...args] = (scripts['test:fast'] as string).split(' ');
    expect(command).toBe('jest');

    const expected = listTests([]).filter((file) => !file.startsWith(UI_TESTS));

    expect(listTests(args)).toEqual(expected);
  });

  it('runs every test in CI, with the sweeps in a step of their own', () => {
    const [, args] = /run: npm run test:coverage -- (.+)/.exec(ci)!;

    expect(listTests(args!.split(' '))).toEqual(
      listTests([]).filter((file) => !file.startsWith(SWEEPS)),
    );
    expect(ci).toMatch(/run: npm run test:generation/);
    const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    const [, ...sweepArgs] = (scripts['test:generation'] as string).split(' ');
    expect(listTests(sweepArgs)).toEqual(listTests([]).filter((file) => file.startsWith(SWEEPS)));
  });

  it('runs the sweeps in CI when they or any module they load change', () => {
    const paths = /SWEEP_PATHS: (.+)/.exec(ci)![1]!.split(' ');
    // Imports name a module without its extension.
    const modules = paths.map((path) => path.replace(/\.ts$/, ''));
    const loaded = readdirSync(join(ROOT, SWEEPS)).flatMap((name) => {
      const text = readFileSync(join(ROOT, SWEEPS, name), 'utf8');
      // `import type` leaves nothing to run.
      return [...text.matchAll(/^import (?!type )[^;]*? from '@\/([^']+)';/gm)].map(
        (match) => `src/${match[1]}`,
      );
    });

    expect(loaded.length).toBeGreaterThan(0);
    expect(
      loaded.filter((file) => !modules.some((path) => `${file}/`.startsWith(`${path}/`))),
    ).toEqual([]);
    expect(paths).toContain('tests/sweeps');
    expect(paths.filter((path) => !existsSync(join(ROOT, path)))).toEqual([]);
  });

  it('installs the packages once per CI run', () => {
    expect(ci.match(/run: npm ci$/gm)).toHaveLength(1);
  });

  it('pins every action to a commit', () => {
    const uses = workflowValues('uses');

    expect(uses.length).toBeGreaterThan(0);
    expect(uses.filter((value) => !/@[0-9a-f]{40}$/.test(value))).toEqual([]);
  });

  it('pins the EAS CLI to one version', () => {
    const versions = workflowValues('eas-version');

    expect(versions.length).toBeGreaterThan(0);
    expect(versions.filter((value) => !/^\d+\.\d+\.\d+$/.test(value))).toEqual([]);
    expect(new Set(versions).size).toBe(1);
  });
});
