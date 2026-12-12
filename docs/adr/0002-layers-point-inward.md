# ADR-0002: Layers point inward; the domain is pure TypeScript

- **Status:** Accepted
- **Decided:** early phases (no date recorded)
- **Origin:** the first engine phases; `git log -- src/domain`
- **Bounded context:** All (structure)

## Context

The game must be fully playable through automated tests before any screen exists, and the same rules must serve the engine, the solver and the generator. Rules that import React, Expo or storage cannot be tested with plain Jest, and a rule copied into a component drifts away from the engine.

## Decision

- The domain (`src/domain/`) is pure: entities, rules, the reducer, validators and the generator. It imports no React, Expo, storage or randomness source. Randomness comes in as a seed.
- The application layer (`src/application/`) orchestrates the domain through ports: `GameSession`, the repository ports, `SeedSource` and `GenerationClock`. It imports no UI and no concrete storage.
- Infrastructure supplies the adapters and the composition root. Presentation renders view models and forwards callbacks. No component computes legal moves, reads `GameState` or touches storage.
- The engine validates, then reduces. The validator returns a validated action or a rejection, and the reducer applies only validated actions.
- Work that needs data outside the game state lives in the application layer. Restart needs the immutable `LevelDefinition`, so it is a use case, not a reducer action.

## Consequences

- The architecture tests fail the build when a layer imports outward.
- Work runs bottom-up, one layer at a time: a domain rule, then the use case, then the adapter, then the screen.
- Classes and DI frameworks are not added without a concrete need. Readonly types, branded IDs and pure functions are the default.

## Rules

- `AGENTS.md`, "Architecture"; `docs/architecture.md` §4.
