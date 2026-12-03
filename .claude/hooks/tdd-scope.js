#!/usr/bin/env node
// PreToolUse hook for the TDD subagents. Usage: node tdd-scope.js <red|green|refactor>
// Registered in each agent's frontmatter, so it only runs while that agent runs.
// - Edit/Write/NotebookEdit: deny any path outside the role's directories.
// - Bash/PowerShell: deny anything that is not on the role's command allowlist.
// Exits 0 with no output when the call is allowed, so the normal permission flow applies.

const path = require('node:path');

const ROLE = process.argv[2];
const WRITE_DIRS = {
  red: ['tests/'],
  green: ['src/'],
  refactor: ['src/', 'tests/'],
};
const GATE_PHASES = {
  red: ['red', 'status'],
  green: ['green', 'status'],
  refactor: ['refactor', 'status'],
};

// Jest flags that only change what runs or how it prints. Anything that writes files
// (--outputFile, -u/--updateSnapshot, --coverageDirectory) is deliberately absent.
const JEST_FLAGS = new Set([
  '-i',
  '--runInBand',
  '--verbose',
  '--silent',
  '--no-coverage',
  '--onlyFailures',
  '--json',
]);
const JEST_FLAGS_WITH_VALUE = new Set(['-t', '--testNamePattern']);

const isWindows = process.platform === 'win32';
const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `tdd-${ROLE}: ${reason}`,
      },
    }),
  );
  process.exit(0);
}

// Project-relative POSIX path, or null when the path is outside the project.
function relativePath(p) {
  const abs = path.resolve(projectDir, p);
  let rel = path.relative(projectDir, abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  rel = rel.split(path.sep).join('/');
  return isWindows ? rel.toLowerCase() : rel;
}

function inScope(p) {
  const rel = relativePath(p);
  return rel !== null && WRITE_DIRS[ROLE].some((dir) => rel.startsWith(dir));
}

// Split on whitespace, keeping quoted strings together. Returns null on an unclosed quote.
function tokenize(command) {
  const tokens = command.match(/"[^"]*"|'[^']*'|[^\s"']+/g) ?? [];
  if (tokens.join('').replace(/\s/g, '').length !== command.replace(/\s/g, '').length) return null;
  return tokens.map((t) => t.replace(/^(['"])(.*)\1$/, '$2'));
}

function jestArgsOk(args) {
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (JEST_FLAGS_WITH_VALUE.has(a)) {
      i += 1; // the pattern
      continue;
    }
    if (a.startsWith('-') && !JEST_FLAGS.has(a)) return false;
  }
  return true;
}

function commandAllowed(t) {
  const [a, b, c, ...rest] = t;
  // npx jest <paths and read-only flags>
  if (a === 'npx' && b === 'jest') return jestArgsOk(t.slice(2));
  // npm test / npm run test[:suite] [-- <jest args>]
  if (a === 'npm' && (b === 'test' || (b === 'run' && /^test(:[a-z]+)?$/.test(c ?? '')))) {
    const after = b === 'test' ? t.slice(2) : t.slice(3);
    if (after.length === 0) return true;
    return after[0] === '--' && jestArgsOk(after.slice(1));
  }
  // node scripts/tdd-gate.mjs <own phase|status> [--expect <phase>]
  if (a === 'node' && b?.replace(/\\/g, '/') === 'scripts/tdd-gate.mjs') {
    return (
      GATE_PHASES[ROLE].includes(c) && rest.every((x) => /^(--expect|red|green|refactor)$/.test(x))
    );
  }
  // read-only git
  if (a === 'git' && (b === 'status' || b === 'diff'))
    return !t.some((x) => x.startsWith('--output'));
  // typecheck: green and refactor
  if (ROLE !== 'red' && a === 'npm' && b === 'run' && c === 'typecheck' && t.length === 3)
    return true;
  if (ROLE !== 'red' && a === 'npx' && b === 'tsc' && t.slice(2).every((x) => x === '--noEmit'))
    return true;
  // lint and format: refactor only, on in-scope paths
  if (ROLE === 'refactor') {
    if (a === 'npm' && b === 'run' && c === 'lint' && t.length === 3) return true;
    if (a === 'npx' && b === 'eslint') return t.slice(2).every((x) => x === '--fix' || inScope(x));
    if (a === 'npx' && b === 'prettier') {
      const args = t.slice(2);
      return (
        args.some((x) => x === '--write' || x === '--check') &&
        args.every((x) => x === '--write' || x === '--check' || inScope(x))
      );
    }
  }
  return false;
}

let raw = '';
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  if (!WRITE_DIRS[ROLE]) deny(`unknown role "${ROLE}" in the hook command`);

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    deny('could not read the hook input'); // fail closed: this hook is a guard
  }
  const tool = input.tool_name;
  const ti = input.tool_input ?? {};

  if (tool === 'Edit' || tool === 'Write' || tool === 'NotebookEdit') {
    const target = ti.file_path ?? ti.notebook_path;
    if (typeof target !== 'string' || !inScope(target)) {
      deny(
        `may only edit files under ${WRITE_DIRS[ROLE].join(' and ')}; "${target}" is out of scope. Report what you need instead.`,
      );
    }
    process.exit(0);
  }

  if (tool === 'Bash' || tool === 'PowerShell') {
    const command = String(ti.command ?? '').trim();
    if (/[;&|<>`]|\$\(/.test(command)) {
      deny('run one command per call, without pipes, &&, ; or redirects.');
    }
    const tokens = tokenize(command);
    if (!tokens || !commandAllowed(tokens)) {
      deny(
        `"${command}" is not on the ${ROLE} allowlist (jest, test scripts, tdd-gate ${GATE_PHASES[ROLE][0]}, git status/diff${ROLE === 'red' ? '' : ', typecheck'}${ROLE === 'refactor' ? ', lint, eslint, prettier' : ''}).`,
      );
    }
    process.exit(0);
  }

  process.exit(0); // Read, Grep, Glob: allowed
});
