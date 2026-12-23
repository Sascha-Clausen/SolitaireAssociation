# ADR-0046: Visual options belong to the presentation

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik (SOL-92)
- **Origin:** SOL-92
- **Bounded context:** Presentation, Persistence

## Context

One application type held every advanced setting, from solver branches to drag tilt and the sound of each cue. Each new visual setting changed a layer that has no use for it.

## Decision

- The options form three groups. Generation and gameplay options are defined in `src/application/options/`; presentation options (drag, motion, haptics, sound) in `src/presentation/options/`.
- Each option has one entry that holds its default and its range or choices; the types are derived from the entries.
- There is still one store and one flat saved entry, with the same key and version.
- The application checks its own fields and carries the fields it does not know. The presentation checks its own fields when it reads the store.
- Every setting stays visible to every player, the solver settings included.

## Consequences

- A new visual option needs no change in the application or the infrastructure.
- Do not read a drag, motion, haptics or sound option straight from `options.get()`: use `useAppOptions()` or `readAppOptions`.
- An option name is used in one group only, because the entry is flat.
- This amends ADR-0040.

## Rules

`docs/game-rules.md` §12.4; `docs/level-format.md` §8.
