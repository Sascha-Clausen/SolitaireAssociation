# ADR-0026: Generated levels are the only levels

- **Status:** Amended by ADR-0048 (a new game first loads from memory) and ADR-0056 (the Throw lab's practice table)
- **Decided:** 2026-12-17, SOL-46
- **Origin:** SOL-46; supersedes ADR-0003
- **Bounded context:** Level generation

## Context

ADR-0003 kept the three handcrafted levels, the level select and completed-level progress in the code, wired and tested, with no screen routing to them. They cost a second load path, a second kind of save, a progress store and about 25 test suites that started a game from a fixture level. They gave the player nothing, and their one benefit, an independent engine check from scripted solutions, is carried by the generated levels: every generated level replays its own solution (50-seed property test, 500-seed sweep per difficulty), and the domain fixture tests cover the engine directly.

## Decision

- A level exists only as a generated level: `gen-<mode>-<seed>`. The code has no shipped level file, `LevelRepository`, `ProgressRepository`, level select or Next level.
- A level loads only by its generated ID: from the definition in the active save, or else rebuilt from the ID. Any other ID is `LevelNotFoundError`. A Custom ID with no save is also not found.
- A save always carries generation metadata. A save without it (a shipped level's, from an older build) reads as absent.
- Completing a level records nothing outside the game save. The win overlay offers New level (a preset difficulty only) and Home.
- The old `progress` storage entry is never read. It stays on a phone that has it, harmless.

## Consequences

- A new kind of level, a campaign or a completion record needs a new ADR that supersedes this one.
- Tests start a game from a saved game (`makeServices` seeds the fixture level as a Custom game's save), not from a level repository. A level fixture needs no `gen-` ID unless its save goes through the real repository, which checks the ID against the metadata.
- The level schema and validator stay: generated levels and saves still use them.

## Rules

- `docs/level-format.md` §8 and §9; `docs/game-rules.md` §1 and §12.1.
