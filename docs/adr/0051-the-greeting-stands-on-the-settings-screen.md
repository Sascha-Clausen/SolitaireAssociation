# ADR-0051: The greeting stands on the Settings screen

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik (SOL-101)
- **Origin:** SOL-101
- **Bounded context:** Presentation

## Context

ADR-0050 put the greeting on the start screen, under the Settings button. Erik wants it at the top of the settings instead. There Sunny Meadow's white cloud passes behind it, and white text runs into the cloud.

## Decision

- The greeting stands on the Settings screen, above the title and under the Back button, and scrolls with the settings.
- The start screen shows no greeting and reserves no height for it.
- Each theme sets the greeting's color and halo: black without a halo in Sunny Meadow, white as before in Classic Felt and Neon Horizon, whose backgrounds are dark.

## Consequences

- This amends ADR-0050. Its rules on the text and the font stand; its rule on the color does not.
- Do not put the greeting on a second screen.

## Rules

- `docs/game-rules.md` §12.1 and §12.7.
