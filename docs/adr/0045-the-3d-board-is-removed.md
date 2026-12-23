# ADR-0045: The 3D board is removed; the game has one board

- **Status:** Accepted
- **Decided:** 2026-12-22, by Erik (SOL-88)
- **Origin:** SOL-88
- **Bounded context:** Presentation, Persistence, Platform

## Context

ADR-0034 shelved the 3D board but kept it compiling and tested. Every change to the board's view models still had to keep it working, and Three.js was part of the app for every player, because the game screen imported it.

## Decision

- The 3D board, its tests, its typeface, and the packages `three` and `expo-gl` are deleted. Loading it on demand was considered and rejected: it would keep the maintenance work.
- The game has one board. The **Board** advanced setting is gone.
- A `boardStyle` in a saved options or player settings entry is ignored, and the other saved values are kept. The options entry keeps its key and version.

## Consequences

- This supersedes ADR-0017 and ADR-0034, and replaces what ADR-0040 says about the 3D board and its frame-rate counter. What ADR-0021, ADR-0023, ADR-0024, ADR-0025, ADR-0029 and ADR-0036 say about the 3D board no longer applies; the rest of them stands.
- Do not add a second board without a new ADR. Git history keeps the old code.

## Rules

`docs/game-rules.md` §12.4 and §12.6; `docs/level-format.md` §8; `docs/ui.md` §9.
