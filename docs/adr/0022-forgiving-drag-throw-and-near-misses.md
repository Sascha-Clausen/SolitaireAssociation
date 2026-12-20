# ADR-0022: A drag helps the player aim, without revealing the answer

- **Status:** Accepted
- **Decided:** 2026-12-13, by Erik
- **Origin:** SOL-27
- **Bounded context:** Presentation

## Context

Dragging a card should be fun and forgiving: a quick flick should send the card, and a drop that is slightly off should still land where the player meant. The game rewards finding the right foundation category, and a rejected tableau move is free while a wrong category costs a move. Help that picks the target must not turn into help that solves the association.

## Decision

- **Under the finger wins.** At any speed, a release over a pile other than the source column is a normal drop there. A throw never overrides what the player pointed at.
- **A throw aims within a cone** around the flick direction, over nothing or over the source column, above **Throw speed**. Smallest angle first, then nearest.
- **Tableau aim is legal-only.** A rejected tableau move is free, so aiming only at legal columns reveals nothing the player could not learn by trying.
- **Foundation aim is by position.** The slot nearest the flick line takes the card whether or not it matches. Legal-only aim there would solve the association; a wrong slot is a wrong association and costs a move.
- **A foundation slot in the cone beats a column.** The slot is picked by position alone, so preferring it reveals nothing.
- **Near misses are forgiven** on slow drops over empty felt or a rejecting column: the nearest legal column within about one card width, or, from empty felt only, the nearest foundation slot by position. A rejected column drop is free, so it is never turned into a foundation move that could cost one. A slow release on the source column stays there.
- **Aim sees only what the player sees:** a pile scrolled out of view is never a throw or near-miss target.
- One **Drag help** player setting, on by default, covers both. Off, a card lands only under the finger. The feel numbers are development options (`docs/game-rules.md` §12.4).
- Both boards use the same pure function, `aimDrop`, so they cannot drift apart.

## Consequences

- A change that lets aim see the foundation's legality changes what the game rewards; it needs a new ADR.
- New drop targets register `legal` with their zone, or throws and near misses skip them.
- The under-the-finger drop stays `findDropTarget`; aim is added around it, never inside it.

## Rules

- `docs/game-rules.md` §5.6, §12.4, §12.6.
- `docs/ui.md` §5 and §9.
