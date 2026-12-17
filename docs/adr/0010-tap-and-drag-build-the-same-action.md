# ADR-0010: Tap and drag build the same action; selection is presentation state

- **Status:** Accepted
- **Decided:** early phases (drag: device check 2026-12-03)
- **Origin:** taps and drag in the early phases; `git log -- src/presentation/drag`
- **Bounded context:** Presentation

## Context

Players can tap or drag. A drag must not get rules, costs or feedback of its own, and it must not become a route around the accessible tap path. The engine should not know which card the screen has highlighted.

## Decision

- A drop builds the same `GameAction` as tapping the lifted card and then the target, and runs the same path: the same cost, rejection, banner, haptics, animation, celebration and autosave.
- A drop with no target, or on the source column, snaps the card back at zero cost. A drag that the system cancels snaps back silently.
- Taps remain the accessible path. A screen reader reads the destinations as hints from the selector.
- The selected card (`selectedCardId`) is presentation state in the `useGame` controller. It is not part of `GameState`, and it never enters the save or the reducer.
- Legal destinations are not drawn on the board. The selector asks the domain validator only to feed those hints.

## Consequences

- A new gesture must end in an existing `GameAction`. A rule that only a drag obeys is a bug.
- A new on-screen state is presentation state unless the rules need it.

## Rules

- `docs/game-rules.md` §5.6; `docs/ui.md` §4 and §5.
