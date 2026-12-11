# Guide 09 (M3): Simplify Non-Fatal Persistence Failures to `console.warn` (`SessionLogger`)

- **Priority:** Medium (removes dead error-plumbing across ~15 application files)
- **Complexity:** Low–Medium (~0.5 day)
- **Layers:** `application`, `docs`
- **Dependencies:** None (doing this before [Guide 10](10-unify-search-and-repositories.md) simplifies the unified search helper)
- **Test commands:** `npm run test:application`, `npm run test:fast`

## Problem & Current State

- `src/application/game-session-types.ts` defines `PersistenceFailure` and threads `readonly failures: readonly PersistenceFailure[]` through `GameSessionLoadResult`, `GameSessionActionResult`, `SaveRead`, `CreateGeneratedGameResult`, `CreateCustomGameResult`, and `LoadCustomSettingsResult`.
- Every use case carefully accumulates `failures` arrays and returns them, yet **no presentation hook or screen ever reads `result.failures`**.
- **Locked decision (#3):** Non-fatal storage failures are logged via `SessionLogger.warn` (`console.warn` in `composition-root.ts`) only; remove the unused `failures` return plumbing.

## Target Design & Implementation Steps

1. **Update rule docs first (where `failures` is mentioned):**
   - `docs/generation.md` §4: Update `createGeneratedGame`, `createCustomGame`, and `loadCustomSettings` descriptions to state that failed reads/writes are logged via the logger (not returned in a `failures` list).
2. **Simplify `src/application/persistence.ts` & `game-session-types.ts`:**
   - Remove `PersistenceFailure` type from `src/application/game-session-types.ts` (keep `PersistenceOperation` and `SessionLogger`).
   - Change `reportPersistenceFailure(logger, operation, error)` to return `void` (calls `logger?.warn(...)` only).
   - Simplify `readSave(dependencies)` to return `Promise<GameSaveV2 | null>` (logs and returns `null` on read error).
   - Simplify `saveGame(games, save, logger)` to return `Promise<void>` (logs and keeps going on write error).
   - Remove `readonly failures` from:
     - `GameSessionLoadResult`
     - `GameSessionActionResult`
     - `CreateGeneratedGameResult` (returns `{ readonly levelId: string }`)
     - `CreateCustomGameResult` (returns `{ readonly levelId: string }`)
     - `LoadCustomSettingsResult` (or return `Promise<CustomSettings>` directly — check callers!)
3. **Update application use cases:**
   - `apply-game-action.ts`, `undo-game-action.ts`, `restart-level.ts`, `flush-game.ts`, `load-level.ts`, `create-generated-game.ts`, `create-custom-game.ts`, `load-custom-settings.ts`, `load-level-select.ts`.
   - Ensure every caught persistence error still calls `reportPersistenceFailure(logger, operation, error)` so `console.warn` always fires in runtime and tests can assert on a spy `SessionLogger`.
4. **Update presentation callers (if `readSave` / `loadCustomSettings` return types slim down):**
   - `use-difficulty-picker.ts` (`readSave(services)` → `saved` directly instead of `read.saved`).
   - `use-custom-settings.ts` (`loadCustomSettings()` and `readSave(services)`).
5. **Update application tests:**
   - In `tests/application/persistence.test.ts`, `game-session.test.ts`, `use-cases/*.test.ts`: assert that storage failures call `logger.warn(...)` and do not roll back gameplay or throw, instead of asserting on `result.failures`.

## Files to Modify

- `docs/generation.md` (§4)
- `src/application/game-session-types.ts`
- `src/application/persistence.ts`
- `src/application/use-cases/{apply-game-action,undo-game-action,restart-level,flush-game,load-level,create-generated-game,create-custom-game,load-custom-settings,load-level-select}.ts`
- `src/presentation/hooks/{use-difficulty-picker,use-custom-settings}.ts` (if `readSave` / `loadCustomSettings` simplify)
- `tests/application/**/*.test.ts` (update `failures` assertions to `logger.warn` assertions)

## Verification & Acceptance Criteria

- [ ] `grep "PersistenceFailure" src/` returns zero matches.
- [ ] Every non-fatal storage failure still logs via `SessionLogger.warn` and preserves in-memory gameplay state.
- [ ] `npm run test:application`, `npm run test:fast`, `npm test`, `npm run test:coverage` (>= 90% application), `npm run typecheck`, `npm run lint` pass.
