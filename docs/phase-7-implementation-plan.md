# Phase 7 Implementation Plan — Index

**Status:** WP 0–10 are complete (session flush, selection state, action runner with busy guard and feedback, tableau moves and empty-column destinations, waste-to-tableau moves, foundation activation and assignment, out-of-moves overlay with the demo +5 grant, completion overlay with next level via `router.replace` and level-select progress refresh on focus, restart confirmation from the menu and the out-of-moves overlay with immediate replay after completion, AppState background flush guarded by the busy flag and resume after remount). `GameScreen` forwards card, column, foundation-slot, and grant taps to `useGame`, and the hook ignores selection while the game is not playing. WP 11 (release) is next.

**Goal:** Make the existing board fully playable by wiring taps to the engine, then prove it with tests.

---

## How this plan is split

This plan is deliberately split into small files. A 32k-context model must **not** read the whole plan or the whole repository.

- Read this index first.
- Then read **one work package file**.
- Then read only the source files listed in that work package.
- Do not open other work packages unless the current one explicitly says so.

A typical session should use:

```text
index (~1.5k tokens) + one work package (~1–2k tokens) + 2–4 source files (~2–5k tokens)
```

That leaves most of the 32k window for reasoning and edits.

---

## Session prompt template

Give the small model a prompt like this, replacing the work package file:

```text
Read docs/phase-7-implementation-plan.md and docs/phase-7/03-action-runner.md.

Follow the TDD loop in the work package exactly:
1. Write one failing test first.
2. Run the targeted test command and confirm it fails for the stated reason.
3. Implement the minimum.
4. Run the targeted test until green.
5. Repeat for the next listed test.
6. Run the final checks.

Read only the files listed under "Read first". Do not open other work packages.
Do not implement anything from later work packages.
```

---

## Strict TDD protocol

Every work package uses the same loop. Do not skip steps.

1. **Red:** Add exactly one test from the package's test list.
2. **Run:** Run the targeted command, for example:
   ```bash
   npx jest tests/components/phase-7/selection.test.tsx -t "selects a face-up tableau card"
   ```
3. **Verify the red:** Confirm it fails for the expected reason, not because of a syntax error or missing import.
4. **Green:** Write the minimum production code needed for that one test.
5. **Run:** Rerun the same targeted test until green.
6. **Refactor:** Clean up only the code touched by that test.
7. **Next test:** Repeat with the next listed test.
8. **Package check:** Run:
   ```bash
   npm test
   npm run typecheck
   npm run lint
   ```

Rules:

- Never write production code before the first failing test.
- Never add tests retrospectively to raise coverage.
- One test at a time. Do not add all tests in a package in one edit.
- Keep test names behavior-focused.
- If a test fails for an unexpected reason twice, stop and inspect before adding more code.
- Do not change domain rules or level JSON to make a test pass.

---

## Test setup shortcuts

- Use `tests/components/test-utils.tsx` (`TestSafeArea`) for screen tests.
- Use `tests/components/game-screen.test.tsx` as the template for rendering `GameScreen` with `ServicesProvider`.
- Use `tests/components/phase-7/test-services.tsx` (created in WP 2) for in-memory services.
- Do not read a large existing test file end to end. Read only the setup block you need.

---

## Work package order

| WP | File | Focus | Test file |
|---|---|---|---|
| 0 | [00-baseline.md](phase-7/00-baseline.md) | Verify the starting point | none |
| 1 | [01-session-flush.md](phase-7/01-session-flush.md) | `GameSession.flush()` | `tests/unit/application/flush-game.test.ts` |
| 2 | [02-selection.md](phase-7/02-selection.md) | Selection state and highlighting | `tests/components/phase-7/selection.test.tsx` |
| 3 | [03-action-runner.md](phase-7/03-action-runner.md) | Busy guard, feedback, draw/recycle, grant, restart | `tests/components/phase-7/action-runner.test.tsx` |
| 4 | [04-tableau.md](phase-7/04-tableau.md) | Tableau moves and empty columns | `tests/components/phase-7/tableau.test.tsx` |
| 5 | [05-waste.md](phase-7/05-waste.md) | Waste-to-tableau movement | `tests/components/phase-7/piles.test.tsx` |
| 6 | [06-foundation.md](phase-7/06-foundation.md) | Activation, assignment, incorrect associations | `tests/components/phase-7/foundation.test.tsx` |
| 7 | [07-out-of-moves.md](phase-7/07-out-of-moves.md) | Out-of-moves overlay and +5 moves | `tests/components/phase-7/out-of-moves.test.tsx` |
| 8 | [08-completion-navigation.md](phase-7/08-completion-navigation.md) | Completion, next level, progress refresh | `tests/components/phase-7/completion-navigation.test.tsx` |
| 9 | [09-restart-confirmation.md](phase-7/09-restart-confirmation.md) | Confirmed restart | `tests/components/phase-7/restart.test.tsx` |
| 10 | [10-persistence-resume.md](phase-7/10-persistence-resume.md) | Autosave, AppState flush, resume | `tests/components/phase-7/persistence.test.tsx` |
| 11 | [11-release.md](phase-7/11-release.md) | Full game, device check, docs | `tests/components/phase-7/full-game.test.tsx` |

Do them in order. Each package assumes the previous ones are complete.

---

## Locked decisions

Do not re-decide these.

| Topic | Decision |
|---|---|
| Selection | `Selection` lives in `useGame`, mirrored in a ref. Never in `GameState`. |
| Selection shape | `{ kind: 'tableau', cardId, columnIndex }`, `{ kind: 'waste', cardId }`, or `null`. |
| Selecting | Tap a face-up card with nothing selected. Tap it again to deselect. |
| Same column | Re-select the tapped face-up card. Do not move. |
| Other column | Treat as the destination column. |
| Empty column | The empty placeholder becomes pressable. |
| Foundation | Category selected -> `ACTIVATE_CATEGORY`; word selected -> `ASSIGN_WORD`; nothing selected -> no-op. |
| Draw/recycle | Dispatch and clear selection. |
| +5 moves | `session.grantAdditionalMoves(5)`. |
| Clear selection | After every dispatch attempt, restart, reload, draw, recycle, grant. |
| Busy guard | Ignore taps while an operation is in flight. Use `busyRef` and `busy` state. |
| Feedback | Owned by `useGame`; auto-clears after 2.5s. |
| Invalid moves | Show `That move is not allowed.` for move/assignment rejections. Stay silent for status rejections. |
| Restart | Confirm from the menu and out-of-moves overlay. Replay after completion is immediate. |
| AppState | Add `GameSession.flush()` and call it when the app leaves the active state. |
| Next level | Use `LevelRepository.list()` order. Last level has no next. |
| Navigation | Use `router.replace` for next level. |
| Progress refresh | Refresh level-select data when the route regains focus. |

---

## Global rules

- Every player action goes through `GameSession`.
- Components receive view models and callbacks. They never compute rules.
- Presentation never imports AsyncStorage or repositories.
- Do not change `src/domain/**` or level JSON.
- Do not add dependencies.
- Do not add drag-and-drop, undo, hints, ads, sound, or Phase 8 animations.
- Keep `src/app/**` route files thin.
- Use `await render(...)` and `userEvent` in RNTL 14 tests. Do not install `react-test-renderer`.

---

## Action shapes

```ts
{ type: 'MOVE_TABLEAU_STACK', fromColumnIndex, cardId, toColumnIndex }
{ type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex }
{ type: 'DRAW_CARD' }
{ type: 'RECYCLE_WASTE' }
{ type: 'ACTIVATE_CATEGORY', cardId, slotIndex }
{ type: 'ASSIGN_WORD', cardId, slotIndex }
{ type: 'GRANT_MOVES', amount }
```

---

## Commands

```bash
# One test during TDD
npx jest <test-file> -t "<test name>"

# One test file
npx jest <test-file>

# Package check
npm test
npm run typecheck
npm run lint

# Final check
npm run test:coverage
npx expo-doctor
```

---

## Phase 7 done when

- All work packages are complete.
- A scripted level can be completed using only taps.
- Save, resume, restart, +5 moves, and next-level navigation work.
- `npm test`, `npm run typecheck`, `npm run lint`, and `npx expo-doctor` pass.
- The game has been played on the physical iPhone.
- `docs/implementation-plan.md` and `AGENTS.md` are updated.
