# ADR-0056: The throw lab plays a fixed practice level that is never saved

- **Status:** Accepted
- **Decided:** 2026-12-24, SOL-30
- **Origin:** SOL-30; amends ADR-0026
- **Bounded context:** Presentation

## Context

The throw is tuned by flicking cards on the phone and changing values until it feels right. That needs a table that is the same every time, offers legal columns, illegal columns and foundation slots from the first flick, costs no moves and leaves the game in progress alone. A generated level does none of this reliably, and ADR-0026 allows no other kind of level. The builds that run on the test phone are release builds, so a screen behind a development switch would be missing there (ADR-0040).

## Decision

- There is one hand-made level, the practice table, written in the application. It is not a generated level: its ID is `practice`.
- Only `AppServices.createPracticeSession` loads it. `createSession` and `loadLevel` never do, by any ID.
- The practice session writes nothing: no game save, on an action, a restart or a flush.
- Moves cost nothing on it and it has no undo.
- The Throw lab is the only screen that uses it, and it runs the real board and drag code.
- The Throw lab is in every build, reached from the Advanced settings.

## Consequences

- A change to the board or to dragging shows in the lab without extra work.
- A second hand-made level, or one the player can load or save, needs a new ADR.

## Rules

- `docs/game-rules.md` §12.4; `docs/level-format.md` §8.
