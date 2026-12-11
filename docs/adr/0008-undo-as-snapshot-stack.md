# ADR-0008: Undo is an in-memory stack of card-movement snapshots

- **Status:** Accepted
- **Decided:** 2026-12-09, by Erik (the undo plan was approved)
- **Origin:** PR #39 (gate in PR #40)
- **Bounded context:** Game play (application session)

## Context

Players want to take back a misplaced card. Undo needs the board from before each move. The game save should not grow into a history of the session, and it must be clear whether a taken-back move stays spent.

## Decision

- `GameSession` keeps a stack of board snapshots, one before each card movement: a draw, a recycle, a tableau move, a waste move, a category activation and a correct word assignment, including one that completes a category.
- Incorrect associations and granted moves push nothing, so Undo skips them and takes back the last card movement before them. Rejected actions push nothing.
- The stack holds at most the **Undo depth** option's snapshots (default 50; the oldest is dropped). It lives in memory only. Restart and load clear it, and a relaunch starts with it empty.
- The budget rule comes from the **Undo** option, read at each undo. `charge` (the default) keeps the undone move spent. `refund` gives it back and allows Undo at out-of-moves.
- The board comes from the snapshot. The move counter never does: it is computed from the current value.

## Consequences

- A rejected or unavailable undo saves nothing. A restored board saves like any applied action.
- A new undoable action pushes its snapshot where it is applied. The counter logic does not change.
- Undo is not a reducer action. It lives in the session because it needs a history the reducer does not hold.

## Rules

- `docs/game-rules.md` §10.3, §10.6 and §12.4.
