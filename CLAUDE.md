@AGENTS.md

## Claude Code

- TDD runs through the `/tdd-cycle` skill and the `tdd-red`, `tdd-green` and `tdd-refactor` subagents in `.claude/agents/`. Each agent is told which paths it may edit; no hook enforces this (ADR-0014), and `scripts/tdd-gate.mjs` proves each phase.
- `.tdd/` holds the current cycle's gate state. Do not edit it by hand.
