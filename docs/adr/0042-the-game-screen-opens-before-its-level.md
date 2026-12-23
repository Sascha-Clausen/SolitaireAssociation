# ADR-0042: The game screen opens before its level exists

- **Status:** Amended by ADR-0048 (a search is cancelled through an `AbortSignal`, and nothing waits for the save)
- **Decided:** 2026-12-22, by Erik
- **Origin:** SOL-4
- **Bounded context:** Presentation

## Context

A level takes up to a few seconds to search for. The player waited on the start screen or the Custom screen with a spinner, and then the game appeared at once. The wait should look like a part of the game: the screen slides in and the cards are shuffled.

## Decision

- Choosing a new game opens `/game/new` at once. What to search for is a request held in memory (`NewGameProvider`), never a route parameter. `/game/new` without a request leads to the start screen.
- The game screen runs the search and shows the empty table with the shuffle until the level is saved.
- A search is cancelled only through `SearchControl`, which it checks between candidates and once more right before the save. The save is the point of no return: once it starts, Back does nothing until the level is on screen.
- New level searches on the same screen, without a route replace. A cancel or a failure keeps the old game.
- A failed first search returns to the screen that asked for it, which shows the error and retries the same request.

## Consequences

- Motion that runs during a search runs on the UI thread (Reanimated), because the search uses the JavaScript thread.
- A new way to start a level passes `SearchControl` to the use case and never writes a save after a cancel.
- No route parameter marks a new or replaced game. `replaced` and `deal` are gone, and so is the game route's `animation: 'none'`.
- This amends ADR-0028 and ADR-0033 where they say New level replaces one screen with another. The pan, the depth rule, the JavaScript stack and the slide stand.

## Rules

`docs/game-rules.md` §12.1, §12.2, §12.3, §12.8, §12.9; `docs/ui.md` §2.
