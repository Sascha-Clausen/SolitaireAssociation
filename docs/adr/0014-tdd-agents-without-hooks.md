# ADR-0014: The TDD subagents carry no hooks, so they load in cloud sessions

- **Status:** Accepted
- **Decided:** 2026-12-11, by the project owner
- **Origin:** branch `claude/project-thread-t3qhs3`
- **Bounded context:** Delivery workflow

## Context

`/tdd-cycle` hands each phase to the `tdd-red`, `tdd-green` and `tdd-refactor` subagents in `.claude/agents/`. Each agent's header carried a `PreToolUse` hook that limited its writable paths and shell commands. Cloud sessions did not offer any agent with a `hooks:` block, so `/tdd-cycle` fell back to running every phase in the main session. A test branch showed that removing the hook was enough for an agent to load; the model and effort settings were not the cause.

## Decision

- The TDD agent headers declare no hooks.
- Each agent's path and command limits are instructions in its own file, not an enforced guard.
- `scripts/tdd-gate.mjs` stays the proof of each phase: Red may not change `src/`, Green may not change `tests/`, and every gate reruns Jest.

## Consequences

- Do not add a `hooks:` block to an agent header; a guard would have to live in `.claude/settings.json` and tell the agents apart.
- Nothing stops an agent from editing config, docs or the gate itself, or from rerunning `start`. Review the diff of every TDD cycle for files outside `src/` and `tests/`.

## Rules

- `CLAUDE.md`, "Claude Code"; `.claude/skills/tdd-cycle/SKILL.md`.
