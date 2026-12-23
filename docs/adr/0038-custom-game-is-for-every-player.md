# ADR-0038: Custom game is a player feature in every build

- **Status:** Amended by ADR-0040
- **Decided:** 2026-12-21, by Erik (SOL-63)
- **Origin:** SOL-63
- **Bounded context:** Presentation, Delivery workflow

## Context

The Custom settings were a development tool: hidden without development tools, English only and captioned "Development only" (ADR-0015, ADR-0031). The start screen should offer a player their own game next to Easy, Medium and Hard.

## Decision

- **Custom game** is a player feature. Its start-screen row and the `/custom` screen are in every build; neither reads `devToolsEnabled()`.
- Its text is part of both language tables, like every player screen. All twelve settings are offered, with the same ranges, steps and starting values.
- The Developer options screen and option saving stay behind `devToolsEnabled()`, and their text stays English.
- A failed search tells the player the time limit and the most common problem, without attempt counts. Any other failure shows a general text, never the application's message.

## Consequences

- A new Custom setting or check needs its text in both tables.
- A store build has no Developer options, so a player's search runs with the default time limit.
- This replaces only what ADR-0015 and ADR-0031 say about the Custom settings. The rest of both stands.

## Rules

`docs/game-rules.md` §12.1 and §12.3; `docs/level-format.md` §8; `docs/generation.md` §2.1.
