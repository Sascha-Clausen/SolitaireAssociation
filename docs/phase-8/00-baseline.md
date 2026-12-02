# WP 0 — Baseline and Phase 7 Gate

**Context budget:** Read this file and the Phase 7 index only. Do not change code.

## Goal

Confirm the Phase 7 interaction gate is met and record the starting point for Phase 8.

## Steps

1. Read `docs/phase-7-implementation-plan.md`. Confirm every work package is done.
2. Read the Phase 7 section of `docs/implementation-plan.md`. Every task must be checked.
3. Run:

   ```bash
   npm test
   npm run typecheck
   npm run lint
   ```

4. Record the test count and suite count. Do not compare against an old number; use the current output.
5. If `npm test` fails with a Jest configuration error (for example `Option "transform" must be of type: object`), stop immediately. Report the error, the output of `git diff jest.config.js`, and `git status --short`. Do not repair the config; that is Phase 7 cleanup work.
6. Read these files only:
   - `src/presentation/hooks/use-game.ts`
   - `src/presentation/selectors/game-view-model.ts`
   - `src/presentation/components/game-view.tsx`
   - `src/presentation/screens/game-screen.tsx`
7. Confirm `useGame` returns all of these: `phase`, `level`, `state`, `viewModel`, `error`, `reload`, `restart`, `selectedCardId`, `pressCard`, `pressColumn`, `pressFoundationSlot`, `feedback`, `busy`, `draw`, `recycle`, `grantMoves`, `nextLevelId`.
8. Confirm `GameView` accepts `onCardPress`, `onColumnPress`, `onFoundationSlotPress`, `onDraw`, `onRecycle`, `onGrantMoves`, `onNextLevel`, `onReplay`, `onRestart`, `onExit`, `onLevelSelect`.
9. Run `git status --short`. List any stray files from earlier work. Do not delete them without asking the user.

## Known starting condition

When this plan was written (2026-12-02) the working tree was **not** at the Phase 7 gate:

- `jest.config.js` had been replaced by an 11-line file ending in `transform: false`, which fails Jest configuration validation.
- An untracked `babel.config.js` and two `@babel/preset-*` devDependencies had been added to `package.json`.
- `src/application/game-session.ts` had been partially rewritten and did not match the Phase 7 session API.
- `tests/components/phase-7/` did not exist.
- Stray files existed: `helloWorld.txt`, `src/application/use-cases/flush.js`.

Expect this package to stop and report. Finish Phase 7 first, then run WP 0 again.

## Do not

- Do not start any Phase 8 work package.
- Do not edit source, tests, or docs.
- Do not "fix" Phase 7 while checking it. If Phase 7 is incomplete, stop and report the missing package.

## Done when

- All three commands pass.
- Phase 7 is complete.
- You can name the `useGame` return fields and the `GameView` callback props from memory.
- The baseline test count is recorded in your response.
