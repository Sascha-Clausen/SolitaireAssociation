# ADR-0060: Eight sounds start with Marimba

- **Status:** Superseded by ADR-0062
- **Decided:** 2026-12-27, by Erik
- **Origin:** the PR "Start with the huge word bank and eight Marimba sounds"; amends ADR-0039
- **Bounded context:** Presentation

## Context

ADR-0039 kept every sound on Classic and left the default for players to a later decision, once both banks had been compared on a phone.

## Decision

- Tap, Thud, Error, Unlock, Grant, Category, Win and Lose default to `marimba`.
- Draw, Place, Undo, Recycle, Send back, Restart and Deal, the sounds of cards being handled, default to `classic`.
- Each sound still picks its bank on its own. There is no migration: a saved choice stays.

## Consequences

- The default is named per sound in `src/presentation/options/presentation-options.ts`; a new sound in the menu needs one.
- Both banks stay complete, because a player can pick either for every sound.

## Rules

`docs/game-rules.md` §12.4 and §12.5; `docs/level-format.md` §8.
