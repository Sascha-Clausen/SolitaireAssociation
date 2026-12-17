# ADR-0025: The game has no screen reader or Reduce Motion support

- **Status:** Accepted
- **Decided:** 2026-12-17, by Erik
- **Origin:** PR #81
- **Bounded context:** Presentation

## Context

Erik does not use a screen reader or the phone's Reduce Motion setting, and will not build support for them. Labels, hints, announcements and the Reduce Motion branches made every component and test carry code for a use the game does not serve.

## Decision

- Components set no accessibility props: no labels, hints, roles, states, live regions or hidden-from-reader flags. Tests find elements by test ID or visible text.
- The game does not announce anything to a screen reader, and it does not read the screen reader or Reduce Motion settings of the phone.
- Animations always play. The Auto board is the 3D board.
- Do not add the code back piecemeal. Supporting a screen reader or Reduce Motion again needs a new ADR that supersedes this one.

## Consequences

- A new component needs a `testID` for tests and nothing else for accessibility.
- Test IDs and visible text are the only way tests reach an element.

## Rules

- `docs/game-rules.md` §12.6; `docs/ui.md` (Testing).
