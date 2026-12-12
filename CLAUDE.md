@AGENTS.md

## Claude Code

- The `/tdd-cycle` and `/ship-change` skills are switched off (`user-invocable: false`, `disable-model-invocation: true`). The `tdd-red`, `tdd-green` and `tdd-refactor` subagents in `.claude/agents/` remain. Each agent is told which paths it may edit; no hook enforces this (ADR-0014), and `scripts/tdd-gate.mjs` proves each phase.
- `.tdd/` holds the current cycle's gate state. Do not edit it by hand.
