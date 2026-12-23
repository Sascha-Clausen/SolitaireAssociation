# ADR-0037: A stuck player sends a category back

- **Status:** Accepted
- **Decided:** 2026-12-21, by Erik (SOL-61)
- **Origin:** SOL-61
- **Bounded context:** Game play, Persistence, Presentation

## Context

On harder levels every tableau column can hold a word run, every foundation slot a category, and no card of the draw pile fits a column or a slot. A category cannot leave its slot until it completes (`docs/game-rules.md` §5.4), so only draw and recycle are left, and **Get +5 moves** does not help.

## Decision

- `isStuck(state)` is a pure domain rule computed from the state, never stored or saved. It is a fast heuristic, not a search, and says stuck when in doubt: a needless rescue is cheaper than a trapped player.
- `SEND_BACK_CATEGORY` is a reducer action that the validator accepts only while stuck (`NOT_STUCK` otherwise). The category card goes face-down to the bottom of the draw pile. It costs one move and is undoable as a card movement.
- The slot's words move to `GameState.savedWordIds` under the category card, a new card location. Activation puts them in the slot first, so no work is lost.
- The game save is version 4. Versions 2 and 3 are upgraded with empty `savedWordIds`.
- There is no limit beyond the stuck rule and no Developer option. Only the classic board draws the stack mark (ADR-0034); the hint and the button are screen parts both boards share.

## Consequences

- Every new `GameState` builder sets `savedWordIds`.
- A rule about card locations must include saved words, as `findActiveCardLocation`, `collectActiveCardIds` and the game-state validator do.
- A category card can now reach the draw pile after it was a lock or a key. Its keys stay collected.
- How often Send back fails to rescue is measured separately (SOL-62).
- Rejected for this change: a joker card, a parking spot and hints.

## Rules

- `docs/game-rules.md` §8.6, §9, §10.6, §11 and §12.2; `docs/level-format.md` §8.
