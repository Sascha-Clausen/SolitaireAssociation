# ADR-0041: A dragged run closes around the grabbed card, by transform only

- **Status:** Accepted
- **Decided:** 2026-12-22, by Erik (SOL-6)
- **Origin:** SOL-6
- **Bounded context:** Presentation

## Context

A dragged run kept its full column spacing, so a long run hid much of the board and the player could not see where to drop. Closing the run changes what is drawn, but aiming, throws, the flight target and the column measurements all rest on the full-spacing layout.

## Decision

- The ghost and the column keep their full-spacing layout. Only a transform moves the cards.
- In the ghost the anchor is the grabbed card: its offset is always 0, so it stays under the finger.
- A flight and a snap-back open the run again, so it arrives at full spacing.
- After a drop on a column the anchor is the lowest card, and the others spread out from it.

## Consequences

- The hit point, `findDropTarget`, `aimDrop` and the flight target never depend on the spacing setting.
- A new effect on a carried or landed run must be a transform or an opacity, not a layout change.
- The spread wrapper of a tableau card is always rendered, inside the measured views, because adding or removing it would remount the card.

## Rules

- `docs/game-rules.md` §5.6, §6.2 and §12.4.
- `docs/ui.md` §5 and §7.
