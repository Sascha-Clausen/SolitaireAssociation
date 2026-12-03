#!/usr/bin/env node
// PreToolUse hook: deny file tools (Read, Grep, Glob, Edit, Write, NotebookEdit)
// that target node_modules. Shell commands are covered by block-dirs.sh.
//
// Only path-like fields are checked. Grep's `pattern` is a content regex, so
// searching for the text "node_modules" in project files is still allowed.
// Exits 0 with no output when nothing matches, so the normal permission flow applies.

const PATH_FIELDS = ['file_path', 'notebook_path', 'path', 'glob'];
const NODE_MODULES = /(^|[^A-Za-z0-9_.-])node_modules([^A-Za-z0-9_.-]|$)/;

let raw = '';
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.exit(0); // Unreadable input: do not block.
  }

  const toolInput = input.tool_input ?? {};
  const fields = [...PATH_FIELDS];
  if (input.tool_name === 'Glob') fields.push('pattern'); // Glob's pattern is a path glob.

  const hit = fields.find(
    (field) => typeof toolInput[field] === 'string' && NODE_MODULES.test(toolInput[field]),
  );

  if (hit) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'deny',
          permissionDecisionReason: `Blocked: ${input.tool_name} ${hit} points into node_modules. Dependency files are off limits; read the package's docs or types another way.`,
        },
      }),
    );
  }
  process.exit(0);
});
