# ADR-0051: The greeting stands on the Settings screen

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik (SOL-101)
- **Origin:** SOL-101
- **Bounded context:** Presentation

## Context

ADR-0050 put the greeting on the start screen, under the Settings button. Erik wants it at the top of the settings instead.

## Decision

- The greeting stands on the Settings screen, under the title and above the first setting, and scrolls with them.
- The start screen shows no greeting and reserves no height for it.

## Consequences

- This amends ADR-0050. Its rules on the text, the font and the color stand.
- Do not put the greeting on a second screen.

## Rules

- `docs/game-rules.md` §12.1 and §12.7.
