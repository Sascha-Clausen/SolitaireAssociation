---
name: tdd-cycle
description: Run one or more red-green-refactor cycles with the tdd-red, tdd-green and tdd-refactor subagents. Use when implementing a behavior or a TDD work package, or when the user types /tdd-cycle.
disable-model-invocation: true
user-invocable: false
---

# Red-green-refactor with subagents

You orchestrate; the subagents write. Never write the test or the implementation yourself during a cycle.

If `tdd-red`, `tdd-green` or `tdd-refactor` is not among your agent types (for example when you are yourself a subagent), say so once and run that phase yourself under the same agent file's rules, still proving it with `node scripts/tdd-gate.mjs`.

## Before the first cycle

1. Split the request into behaviors, one per cycle, in an order where each builds on the last. A work package's test bullets usually map to one cycle each.
2. Check that each behavior is stated in `docs/`. If it is new or changed, update the doc first (AGENTS.md workflow) and tell the user.
3. Pick the layer for each behavior: domain, application, infrastructure or presentation.
4. Find the existing tests that pin the old behavior, if the behavior changes: grep `tests/` for the names, values and doc rules involved. Their files are the cycle's `--change` files.

## Each cycle

1. `node scripts/tdd-gate.mjs start --layer <layer> --behavior "<one line>"`, plus `--change <test file>` for each file whose existing tests pin the old behavior. A red baseline stops the cycle: report it.
2. Delegate to `tdd-red` with: the behavior, the doc reference, the layer, a suggested test file, the `--change` files and the tests in them to update or remove, and constraints. Then run `node scripts/tdd-gate.mjs status --expect red`.
   - Gate failure naming a baseline test that pins the old behavior on purpose: run `node scripts/tdd-gate.mjs red --change <its file>` yourself. Red cannot widen the cycle.
   - "already green": drop the cycle and tell the user; do not keep the test.
   - Gate failure: resume the same agent once with the output.
3. Delegate to `tdd-green` with the whole RED REPORT. Then `status --expect green`.
   - "blocked": go back to Red with the reason, or ask the user for a dependency or config change.
4. Delegate to `tdd-refactor` with the changed files (from `status`) and the GREEN REPORT's shortcuts. Then `status --expect refactor`.
   4a. Skip Refactor when the GREEN REPORT says "shortcuts: none" and git diff --stat shows 30 changed lines or fewer in src/. Run node scripts/tdd-gate.mjs status --expect refactor straight away, and tell the user the refactor was skipped.
5. Summarise the cycle for the user in two lines: behavior, files changed. Commit only if the user asked for per-cycle commits.

Two failed attempts at one phase: stop and ask the user, with the last gate output.

## Refactor-only work

`start`, then `tdd-refactor`, then `status --expect refactor`. No red or green step.

## After the last cycle

Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run test:coverage` once.
