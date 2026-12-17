# ADR-0003: Quick play generates every level; shipped levels stay dormant

- **Status:** Superseded by ADR-0026
- **Decided:** with level generation (device check 2026-12-04)
- **Origin:** level generation; `git log -- docs/generation.md`
- **Bounded context:** Level generation

## Context

The first version offered three handcrafted levels, a level select and completion progress. A seeded generator makes a new level at Easy, Medium or Hard with no authored content, so the game no longer needs a campaign. The handcrafted levels still have value: each has a scripted solution, so each is an independent check on the engine.

## Decision

- The player picks a difficulty and the app generates the level on the device. This is quick play. Custom generation exists only in development builds (ADR-0011).
- The shipped levels, `LevelSelectScreen`, `useLevelSelect`, `loadLevelSelect`, `JsonLevelRepository`, `LevelRepository` and `ProgressRepository` stay in the code, wired and tested. No screen routes to them.
- The rules apply unchanged to shipped and generated levels.
- Generated levels record no completed-level progress.

## Consequences

- Do not delete the dormant parts or route a screen to them. That change needs a new ADR that supersedes this one.
- Their validation and scripted-solution tests keep running. A rule change that breaks a shipped level is an engine bug, even though no player sees that level.

## Rules

- `docs/level-format.md` §8 and §9; `docs/game-rules.md` §1 and §12.1.
