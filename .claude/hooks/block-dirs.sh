#!/usr/bin/env bash
# PreToolUse hook: deny shell commands that touch dependency, VCS, or build directories.
set -euo pipefail

INPUT=$(cat)
COMMAND=$(printf '%s' "$INPUT" | node -e '
  let s = "";
  process.stdin.on("data", (d) => (s += d));
  process.stdin.on("end", () => process.stdout.write(JSON.parse(s).tool_input?.command ?? ""));
')

START="(^|[[:space:]\"'=:(<>/\\\\])"
END="(\$|[[:space:]\"';|&)<>/\\\\])"

# node_modules and .git: blocked as a bare name or inside a path.
ALWAYS="${START}(node_modules|\\.git)${END}"
# vendor, build, dist: blocked only inside a path, so "npm run build" still works.
IN_PATH="[/\\\\](vendor|build|dist)${END}|${START}(vendor|build|dist)[/\\\\]"

if printf '%s' "$COMMAND" | grep -qE "${ALWAYS}|${IN_PATH}"; then
  echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"Blocked: the command touches node_modules, .git, vendor, build, or dist."}}'
fi

# No output otherwise, so the normal permission flow applies.
exit 0
