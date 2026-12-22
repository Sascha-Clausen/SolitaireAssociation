# ADR-0018: Presentation reaches the application only through `AppServices`

- **Status:** Amended by ADR-0040
- **Decided:** 2026-12 with Erik (architecture refactoring roadmap, guide 05)
- **Origin:** `docs/refactoring` guide 05; `git log -- src/application/app-services.ts`
- **Bounded context:** All (structure)

## Context

ADR-0002 points the layers inward, but only the domain and the application were guarded by tests. The React context for the services lived in `src/infrastructure/`, nine presentation files imported infrastructure, and hooks called raw repositories next to the bound use cases.

## Decision

- `AppServices` is a type in `src/application/app-services.ts`. It holds use-case operations, the option and player-settings stores and the `devToolsEnabled` flag. It holds no repository.
- `ServicesProvider`, `useServices` and `useOptionalServices` live in `src/presentation/services-context.tsx`. The provider takes the services as a prop and never builds them.
- `src/app/_layout.tsx` is the composition shell: it calls `createAppServices()` once and passes the result down.
- `src/presentation/` imports nothing from `src/infrastructure/`, `src/app/` or AsyncStorage. `src/infrastructure/` imports no React, React Native, Expo Router, presentation or app code. `tests/architecture/` enforces both.

## Consequences

- A new screen operation becomes a method on `AppServices`, built in the composition root from a use case.
- `createAppServices` returns a `CompositionRoot`, which is `AppServices` plus the raw repositories, for infrastructure tests and for test fakes. Presentation sees only `AppServices`.
- The 3D board takes `showFps` as a prop instead of reading the flag itself.

## Rules

`docs/ui.md` §1, `AGENTS.md` (Architecture).
