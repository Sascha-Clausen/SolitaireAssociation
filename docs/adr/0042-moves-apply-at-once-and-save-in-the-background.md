# ADR-0042: A move applies at once and saves in the background

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik (SOL-84)
- **Origin:** SOL-84
- **Bounded context:** Persistence

## Context

Every move waited for its save before it reached the screen. A save holds the full level, so slow storage made taps and drops lag, and storage that never answered hid the move. Saving in the background needs one write order, or an older state could overwrite a newer one.

## Decision

- A move, an undo, a restart and a grant are applied in memory first and never wait for storage.
- Each storage entry has one write queue, in its repository. Writes take effect in call order, and `load` and `clear` wait for the writes before them.
- The game save keeps only the newest waiting state.
- A failed write is logged and never undoes a move.
- A write has no timeout: writing past a hung write could bring back an older state.

## Consequences

- Nothing in the UI may wait for a game save. Only New level makes the game busy.
- A new writer of an entry goes through that entry's repository, never to storage directly.
- While a write hangs, later writes and reads of that entry wait, so Continue and New level wait.

## Rules

- `docs/level-format.md` §8.
- `AGENTS.md`, "Persistence".
