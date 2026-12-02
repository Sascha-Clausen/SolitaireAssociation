# WP 0 — Baseline

**Context budget:** Read this file and run the commands. Do not change code.

## Goal

Confirm the repository is green before Phase 7 starts.

## Steps

1. Run:

   ```bash
   npm test
   npm run typecheck
   npm run lint
   ```

2. Record the test count. Expected starting point: **509 tests across 46 suites**.
3. Read these files only:
   - `src/presentation/hooks/use-game.ts`
   - `src/presentation/screens/game-screen.tsx`
   - `src/presentation/components/game-view.tsx`
   - `src/domain/models/game-action.ts`
4. Do not edit anything.

## Done when

- All three commands pass.
- You can name the current `useGame` return fields and the `GameView` callback props from memory.
