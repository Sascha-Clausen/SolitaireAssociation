@AGENTS.md

## Claude Code

- TDD runs through the `/tdd-cycle` skill and the `tdd-red`, `tdd-green` and `tdd-refactor` subagents in `.claude/agents/`. Each agent can only edit its own paths; `scripts/tdd-gate.mjs` proves each phase.
- `.tdd/` holds the current cycle's gate state. Do not edit it by hand.
