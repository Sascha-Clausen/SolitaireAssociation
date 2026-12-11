# ADR-0011: Development-only tuning is gated by `__DEV__` and read when work starts

- **Status:** Superseded by ADR-0014
- **Decided:** 2026-12-07 (Custom generator) and 2026-12-09 (Options), by Erik
- **Origin:** PR #32 (Custom generator), PR #41 (Options)
- **Bounded context:** Application (options), Presentation (screens)

## Context

The team tunes generation, undo and drag by playing the game on a phone. Tuning values must never reach a player, and a value left over from testing must never ship. A value changed while a unit of work is running must not produce a half-applied result.

## Decision

- The Custom generator and the Options screen exist only in development builds (`__DEV__`). A release build never shows them, redirects their routes to the start screen, and uses the default of every option.
- All development options live in one in-memory `OptionsStore`. The composition root creates it and saves it in its own versioned entry. Each field is read on its own, so a missing or out-of-range field takes its default.
- Code reads an option when a unit of work starts (a generation request, an action, an undo, a render), never at import. A generation keeps the values it started with.
- Player settings are not development options. They have their own store (ADR-0012).

## Consequences

- A new development option is a field with a default, a range and a row. A new field needs no version bump. A renamed or re-meant field does.
- Do not read an option at module load time.
- An option that would change what a seed makes is not exposed (ADR-0004).

## Rules

- `docs/game-rules.md` §12.3 and §12.4; `docs/level-format.md` §10; `docs/generation.md` §2.1.
