# ADR-0009: A category card caps its tableau column

- **Status:** Accepted
- **Decided:** 2026-12-07; question Q1 decided by Erik, the other answers as recorded in the plan
- **Origin:** PR #29
- **Bounded context:** Game play (tableau)

## Context

Words join a category only in a foundation slot. A category card in a column must therefore stop anything from being stacked on it in the tableau, and its tableau rules must match those of any other card. Erik's answers to the open questions set those rules.

## Decision

- A face-up category card in a column is a cap. Nothing can be placed on it, not even when no words sit under it. A word dropped on it is rejected with its own message, at zero cost.
- A category card can be placed on an empty column or on a same-category word top. It moves together with the same-category words under it, as one category stack, and cannot be split. A lone category card is a capped run of one.
- A category stack can move into an empty foundation slot in one move. If its words reach the requirement, the category completes in that same move.
- A save whose board puts a word on a category card fails validation, so its level starts fresh.

## Consequences

- Invariant 16 holds: a face-up category card is the top card of its column.
- Do not let a word land on a cap, and do not split a category stack. Tableau rules stay uniform for category cards. Only the foundation actions differ.

## Rules

- `docs/game-rules.md` §6.3, §8.1 and §11 (invariant 16).
