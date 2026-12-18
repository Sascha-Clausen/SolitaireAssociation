# ADR-0029: The Settings sheet opens only from the start screen

- **Status:** Amended by ADR-0030 (Settings is a route, not a sheet)
- **Decided:** 2026-12-18, by Erik
- **Origin:** this PR, from a project request to remove the Settings button from the game screen
- **Bounded context:** Presentation

## Context

ADR-0027 opened the Settings sheet from two places: the Settings row on the start screen and a round gear on the game screen. The gear took room in the pile row (on the 3D board it floated over the board), and a game screen with its own settings sheet made the game the place to change look and words mid-level.

## Decision

- The Settings sheet opens **only** from the Settings row on the start screen. The game screen has no Settings button and mounts no Settings sheet.
- Everything else in ADR-0027 stands: every player setting lives in the sheet, and a word bank change applies to the next new game.

## Consequences

- To change a setting during a game, the player goes back to the start screen and returns with Continue. The game is saved, so nothing is lost.
- Do not add a settings entry to the game screen, its menu or its overlays without a new ADR.
- The classic pile row holds only the waste and draw piles.

## Rules

`docs/game-rules.md` §12.1, §12.2 and §12.7; `docs/ui.md` §3.
