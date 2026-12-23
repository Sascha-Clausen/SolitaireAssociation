import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * What CI and the npm scripts promise to cover (ADR-0044).
 */
const ROOT = process.cwd();
const WORKFLOW_DIR = join(ROOT, '.github', 'workflows');
const UI_TESTS = 'tests/presentation/ui/';

const workflows = readdirSync(WORKFLOW_DIR)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => readFileSync(join(WORKFLOW_DIR, name), 'utf8'));

/** The values of every `key:` in every workflow, without trailing comments. */
function workflowValues(key: string): string[] {
  const pattern = new RegExp(`^\\s*(?:-\\s+)?${key}:\\s*([^\\s#]+)`, 'gm');
  return workflows.flatMap((text) => [...text.matchAll(pattern)].map((match) => match[1]!));
}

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
