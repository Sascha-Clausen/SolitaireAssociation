# ADR-0004: Generated levels are deterministic, versioned and proven by replay

- **Status:** Accepted
- **Decided:** with level generation (device check 2026-12-04); the layout decisions of 2026-12-06 by Erik
- **Origin:** level generation; `git log -- src/domain/generation`
- **Bounded context:** Level generation

## Context

The app makes a level on the phone with no authored content, and every level must be winnable within its move budget. Trusting the generator's own reasoning would let an unsolvable level ship. A seed whose output changed between releases would silently change a level the player had already started.

## Decision

- A level is built backwards from the solved end state by inverse steps (`docs/generation.md` §3.2). The forward solution is those steps reversed, so every level comes with a witness solution.
- A level is accepted only when its own witness replays from its initial state through the engine and reaches `LEVEL_COMPLETED` within its move budget. Solvability is proven, not assumed.
- The output is a pure function of seed, mode, word bank and `GENERATOR_VERSION`. The domain never calls `Math.random`; the application layer draws seeds through `SeedSource`.
- Any change to what a seed produces bumps `GENERATOR_VERSION` in the same commit as the difficulty table in `docs/level-format.md` §11.2.
- The knobs that change what a seed makes (`ATTEMPTS_PER_SEED` and `DIFFICULTY_CONFIG`) are not development options. Exposing them would break "same seed, same level".

## Consequences

- Never weaken the replay check, and never call `Math.random` in the domain.
- A generated level lives only in memory and in the save (ADR-0005). Nothing is written to `src/infrastructure/data/levels/`.
- A seed rebuilds the same level only with the same word bank, version and `avoid` set (`docs/level-format.md` §11.4).
- A new layout, difficulty or word rule is planned in the thread and recorded as a new ADR. It is not a quiet config edit.

## Rules

- `docs/generation.md` §1, §3 and §7; `docs/level-format.md` §5.5, §11.3 and §11.4.
