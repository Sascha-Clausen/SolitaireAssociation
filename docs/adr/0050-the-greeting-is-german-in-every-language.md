# ADR-0050: The greeting is German in every language

- **Status:** Amended by ADR-0051 (the greeting stands on the Settings screen)
- **Decided:** 2026-12-23, by Erik (SOL-70)
- **Origin:** SOL-70
- **Bounded context:** Presentation

## Context

The app is a gift, and a line on its start screen is a personal dedication. A translation would change what it says, and a line in the theme's text font would read as a subtitle.

## Decision

- The start screen shows "Hab dich lieb 🫶 — Sascha" under the Settings button, whatever the Language setting is.
- Every theme draws it in Dancing Script. It takes the color and halo of the theme's text on the background.

## Consequences

- Do not translate the greeting, although it stands in every language's text table.
- A new theme takes the shared greeting font (`themes/greeting-font.ts`).
- The default language stays a separate choice (ADR-0031).

## Rules

- `docs/game-rules.md` §12.1.
