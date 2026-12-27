# ADR-0030: Settings is a route that slides in from the right

- **Status:** Amended by ADR-0057 (Drag help and Word bank are on Advanced settings)
- **Decided:** 2026-12-18, by Erik
- **Origin:** SOL-52
- **Bounded context:** Presentation

## Context

ADR-0027 put every player setting in a Settings sheet, a modal dialog over the start screen (ADR-0029 kept it there). Developer options already open as a route that slides in from the right while the background pans (ADR-0028). Settings, the screen every player uses, was the odd one out: a centered card that faded in over a still background.

## Decision

- Settings is the **`/settings` route**. The Settings row on the start screen pushes it; it slides in from the right like Developer options and the background pans with it. The modal sheet is removed, not kept beside the route.
- The screen copies the Developer options shell: a Back header, the title, and a scrolling list of the same rows (Sound, Drag help, Board, Word bank, Theme). It has no Done button; Back is the only way out.
- Back is `router.back()`, or `replace('/')` when the screen was opened without history.
- The word bank notice stays on the screen after a change and is forgotten when the screen is left.
- `/settings` is depth 1 for the background (ADR-0028), like every screen but the start screen.
- It is a route in every build, with no development-tools gate.
- Everything else in ADR-0027 and ADR-0029 stands: every player setting lives here, a word bank change applies to the next new game, and the game screen has no way to open Settings.

## Consequences

- A new player setting is a field of `PlayerSettings` and a row on the Settings screen, never a row on Developer options.
- Do not bring back a Settings dialog, and do not add a second entry to `/settings` from the game screen without a new ADR (ADR-0029).
- The screen paints no opaque background of its own (ADR-0028).

## Rules

`docs/game-rules.md` §12.1, §12.7 and §12.8; `docs/ui.md` §2 and §4.
