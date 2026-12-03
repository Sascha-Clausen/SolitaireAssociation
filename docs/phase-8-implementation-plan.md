# Phase 8 Implementation Plan — Index

**Status:** Complete. All work packages WP 0–8 are done; see the Phase 8 section of `docs/implementation-plan.md`.

**Goal:** Turn the playable Phase 7 build into a stable, accessible, documented MVP.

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
Read docs/phase-8-implementation-plan.md and docs/phase-8/02-motion.md.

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
   npx jest tests/components/phase-8/destinations.test.tsx -t "marks a matching column"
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
- Do not weaken an existing test to make a new change pass.

---

## Work package order

| WP | File | Focus | Main test file |
|---|---|---|---|
| 0 | [00-baseline.md](phase-8/00-baseline.md) | Verify the Phase 7 gate | none |
| 1 | [01-destinations.md](phase-8/01-destinations.md) | Selection model and valid-destination indicators | `tests/components/phase-8/destinations.test.tsx` |
| 2 | [02-motion.md](phase-8/02-motion.md) | Reduced motion and card-enter animation | `tests/components/phase-8/motion.test.tsx` |
| 3 | [03-celebration.md](phase-8/03-celebration.md) | Category-completion animation | `tests/components/phase-8/celebration.test.tsx` |
| 4 | [04-haptics.md](phase-8/04-haptics.md) | Optional haptics | `tests/components/phase-8/haptics.test.tsx` |
| 5 | [05-accessibility.md](phase-8/05-accessibility.md) | Touch targets, labels, small/large layout | `tests/components/phase-8/accessibility.test.tsx` |
| 6 | [06-qa.md](phase-8/06-qa.md) | Backgrounding, save/restore, long session | `tests/components/phase-8/qa.test.tsx` |
| 7 | [07-coverage-dod.md](phase-8/07-coverage-dod.md) | Coverage thresholds and Definition of Done | `jest.config.js` only |
| 8 | [08-release.md](phase-8/08-release.md) | README, docs, device check, final gate | none |

Do them in order. Each package assumes the previous ones are complete.

---

## Locked decisions

Do not re-decide these.

| Topic | Decision |
|---|---|
| Animation library | Use React Native's core `Animated`. Do **not** add a Reanimated Jest setup. |
| Reduced motion | Respect `AccessibilityInfo.isReduceMotionEnabled`; animations become instant. |
| Card enter | Fade + 8 pt lift + `0.96 → 1` scale, 180 ms, once per mount. |
| Celebration | Non-blocking centered overlay, auto-clears after 1.2 s. |
| Selection model | Move `Selection` to `src/presentation/models/selection.ts`. |
| Valid destinations | Computed in the selector with `isGameActionValid`; components only render the flag. |
| Mismatched words | A word assigned to a different category is still a legal attempt, so its slot is marked valid. |
| Haptics | `expo-haptics`; selection, warning, and success only. No sound. |
| Touch targets | 44×44 minimum; use `hitSlop` when the visual must stay small. |
| Coverage | Per-layer thresholds from `docs/implementation-plan.md`. |
| Scope | No drag-and-drop, undo, hints, ads, sound, or new routes. |

---

## Global rules

- Every player action still goes through `GameSession`.
- Components receive view models and callbacks. They never compute rules.
- Presentation never imports AsyncStorage or repositories.
- Do not change `src/domain/**` or the level JSON files.
- Do not add dependencies except `expo-haptics` (installed with `npx expo install`).
- Keep `src/app/**` route files thin.
- Use `await render(...)` and `userEvent` in RNTL 14 tests. Do not install `react-test-renderer`.
- Reuse `tests/components/phase-7/test-services.tsx`; do not duplicate it.
- Do not read a large existing test file end to end. Read only the setup block you need.

---

## Test setup shortcuts

- Use `tests/components/test-utils.tsx` (`TestSafeArea`) for screen tests.
- Use `tests/components/game-screen.test.tsx` as the template for rendering `GameScreen` with `ServicesProvider`.
- Use `tests/fixtures/engine.ts` (`createFixture`, `createLevelFromSpec`, `cardId`, `wordCardId`, `categoryCardId`) for deterministic boards.
- Use `tests/fakes/in-memory-repositories.ts` and `tests/fakes/memory-storage.ts` for persistence tests.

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
npx expo export --platform ios
```

---

## Phase 8 done when

- All work packages are complete.
- Selection and valid-destination indicators are visible and tested.
- Card-enter and category-completion animations run, and reduced motion disables them.
- Haptics fire for selection, invalid moves, and category completion.
- Every interactive control meets the 44×44 touch target or has an equivalent `hitSlop`.
- VoiceOver labels and hints describe every actionable control.
- Small and large iPhone layouts are checked.
- Backgrounding, save/restore, and a long session are tested.
- Coverage thresholds pass.
- `README.md`, `docs/implementation-plan.md`, and `AGENTS.md` are updated.
- The game has been played on the physical iPhone.
- `npm test`, `npm run test:coverage`, `npm run typecheck`, `npm run lint`, and `npx expo-doctor` pass.
