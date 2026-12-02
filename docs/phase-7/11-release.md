# WP 11 — Full Game, Device Check, and Documentation

**Context budget:** Read only the files listed. Do not add new features in this package.

## Goal

Prove a complete game through the UI, verify on the physical iPhone, and close Phase 7.

## Read first

- `tests/fixtures/shipped-level-solutions.ts`
- `src/infrastructure/repositories/json-level-repository.ts`
- `src/presentation/screens/game-screen.tsx`
- `docs/implementation-plan.md` (Phase 7 section only)
- `AGENTS.md` (Current state section only)

## TDD loop

Test file: `tests/components/phase-7/full-game.test.tsx`.

### Test 1 — scripted level completes through taps

1. Load `level-001` from `JsonLevelRepository`.
2. Build the winning line with `buildShippedLevelSolution(level)`.
3. Render `GameScreen` with services backed by that level.
4. Replay each action:
   - `DRAW_CARD` -> press `draw-pile-button`.
   - `ACTIVATE_CATEGORY` / `ASSIGN_WORD` -> press the card, then `foundation-slot-${slotIndex}`.
     - Use `waste-card-${cardId}` if the card is the top waste card.
     - Otherwise use `tableau-card-${cardId}`.
   - `MOVE_TABLEAU_STACK` -> press `tableau-card-${cardId}`, then a card in the destination column or `tableau-column-${toColumnIndex}` if empty.
   - `MOVE_WASTE_TO_TABLEAU` -> press the top waste card, then the destination column.
   - `RECYCLE_WASTE` -> press `recycle-button`.
5. `await waitFor` after each press.
6. Assert `level-completed-overlay` is visible.
7. Run:
   ```bash
   npx jest tests/components/phase-7/full-game.test.tsx -t "scripted level completes through taps"
   ```
8. Fix only wiring bugs. Do not change rules or levels.
9. Rerun until green.

Set `jest.setTimeout(30000);` at the top.

### Test 2 — progress survives

1. After completion, load level-select data through `loadLevelSelect`.
2. Assert `level-001` is in `completedLevelIds`.
3. Run targeted.
4. Rerun until green.

## Manual iPhone check

Run `npx expo start` and open the app in Expo Go.

Verify:

- [ ] Tap-to-select highlights a card.
- [ ] Tapping the same card deselects it.
- [ ] Stack moves work.
- [ ] Empty columns accept moves.
- [ ] Draw and recycle work.
- [ ] Waste cards move to the tableau.
- [ ] Category activation and word assignment work.
- [ ] Incorrect associations show feedback and cost one move.
- [ ] The move counter updates after every action.
- [ ] The out-of-moves overlay appears at zero and +5 resumes play.
- [ ] Completion shows the overlay.
- [ ] Next level opens the following level.
- [ ] Level select shows the completed badge.
- [ ] Menu restart asks for confirmation.
- [ ] Backgrounding and reopening resumes the game.

Stop the dev server.

## Final checks

```bash
npm test
npm run test:coverage
npm run typecheck
npm run lint
npx expo-doctor
```

All must pass.

## Documentation

After the checks pass:

1. In `docs/implementation-plan.md`:
   - Update the status line to Phase 7 complete.
   - Check every Phase 7 task.
   - Add a short "Met." paragraph with the final test count.
2. In `AGENTS.md`:
   - Update **Current state** with the Phase 7 behavior.
   - Update the test count and coverage.
3. Do not update documentation before the tests and device check pass.

## Do not

- Do not add Phase 8 polish.
- Do not change level JSON to make the full-game test pass.
- Do not weaken tests to finish faster.
- Do not mark Phase 7 complete if the iPhone check failed.

## Done when

- The full-game test passes.
- The device checklist is complete.
- All commands pass.
- Both documents are updated.
