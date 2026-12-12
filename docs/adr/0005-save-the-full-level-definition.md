# ADR-0005: The game save holds the full level definition

- **Status:** Accepted
- **Decided:** with level generation (device check 2026-12-04); confirmed by the layout decisions of 2026-12-06, by Erik
- **Origin:** level generation; `git log -- src/infrastructure/repositories`
- **Bounded context:** Persistence

## Context

A generated level cannot be rebuilt from a file, and the generator is still being tuned. A save that held only a seed would change the level under the player whenever the generator or the word bank changed.

## Decision

- The game save (version 2) holds the full `LevelDefinition`, the generation metadata (seed, difficulty, generator version) and the `GameState`.
- The save counts only if its metadata agrees with the level ID and both the definition and the state validate. Otherwise it is treated as absent, and the level starts fresh.
- Version-1 saves are discarded quietly.
- Completed-level progress has its own repository, separate from the game save, so a corrupt game save cannot erase it.
- The Custom settings, the development options and the player settings each have their own versioned entry.

## Consequences

- A generator or word-bank change never breaks a game in progress. Only a missing or invalid save loses its game.
- Never edit a level file to repair a save. A change to the save's shape is a new envelope version.
- The undo history is never saved (ADR-0008).

## Rules

- `docs/level-format.md` §9 and §10.
