# ADR-0043: A new game opens from memory

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik (SOL-85)
- **Origin:** SOL-85; amends ADR-0026
- **Bounded context:** Persistence

## Context

Creating a game returned only its level ID, and the game screen loaded the level from the save. When that first save failed, a Custom game could not be loaded, and a preset game was rebuilt from its ID as a different level, because the ID does not know the categories the generator avoided.

## Decision

- The application holds every new game in memory until the first session opens its ID.
- The held game is handed out once. Later loads read the save, so the holder never has an outdated copy of a played game.
- Creating a game starts its save and does not wait for it (ADR-0042).
- Rejected: reporting the failed save as an error, because the level is fine and playable.

## Consequences

- A new way to create a game must go through `startNewGame`.
- The create use cases and every session need the same holder.

## Rules

- `docs/generation.md` §4.
- `docs/level-format.md` §9.4.
