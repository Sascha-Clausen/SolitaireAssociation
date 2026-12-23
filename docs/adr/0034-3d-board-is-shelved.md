# ADR-0034: The 3D board is shelved behind Developer options

- **Status:** Superseded by ADR-0045
- **Decided:** 2026-12-20, by Erik (SOL-57)
- **Origin:** SOL-57
- **Bounded context:** Presentation, Persistence

## Context

ADR-0017 gave the board a second look, the 3D board, picked by the **Board** player setting with Auto showing 3D. The 3D board does not look good yet, and every new feature that needs both looks (ADR-0017) doubles the layout and gameplay work. Erik wants to park it and come back later, without losing the code or its tests.

## Decision

- The 3D board is shelved. It stays in the code base, compiles and passes its tests, but gets no new gameplay or layout work until a later ADR picks it up again.
- **Board** is a development option (`boardStyle` in `AppOptions`): **Classic** (default) or **3D**. There is no Auto. It is saved in the development options entry, so a build without development tools ignores it and always shows the classic board.
- Board is no longer a player setting. A `boardStyle` that an older build saved in the player settings is ignored, and nothing carries over into the development option, so every player lands on the classic board. The player settings entry is read field by field, so it needs no version bump.
- All 3D tests (`tests/presentation/board3d/`, `tests/presentation/ui/board3d/`) stay in the default run, so `npm test` and `npm run typecheck` prove that the 3D board still works. A change that breaks one of them fixes it with the smallest change.

## Consequences

- A new feature builds for the classic board only. It does not add 3D behaviour, and it does not need "a stated reason" why the 3D board lacks it (this replaces that consequence of ADR-0017).
- `three` and `expo-gl` stay installed and imported by the game screen. Removing them, or loading the 3D board lazily, would be a new decision.
- To pick the 3D board up again, add a new ADR that supersedes this one, and decide then whether Board returns to the Settings screen.

## Rules

- `docs/game-rules.md` §12.4, §12.6 and §12.7; `docs/level-format.md` §8; `docs/ui.md` §9.
