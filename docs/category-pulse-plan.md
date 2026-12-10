# Phase 21 — Pulse the category card when a word joins it (plan)

**Status:** Approved by Erik (2026-12-10): both styles, chosen by an option. In progress. Phase 20 (Undo look, PR 43) is merged; no phase is open.

**Goal:** When a word card (or a word stack) is accepted onto the category card in a foundation slot, that category card plays a short animation, so the player sees where the word went and that it counted. Presentation only: no engine, generator, save or option change.

## 1. What the code has today

Checked on `master` (d777f13).

- A correct `ASSIGN_WORD` returns outcome `APPLIED`, or `CATEGORY_COMPLETED` when it fills the category (`game-reducer.ts`, `completeCategoryIfFull`). On completion the category card and its words leave the board at once.
- An incorrect association returns `INCORRECT_ASSOCIATION`: the card stays put, the hint "Tulip does not belong to Pets." shows, `haptics.warning()` fires.
- `useGame.runOperation` is the one path for taps and drops. It sets `celebration` on `CATEGORY_COMPLETED` (cleared after 1.2 s) and fires haptics: `move` for an applied card move, `success` only on completion, `warning` on a move rejection or incorrect association.
- `FoundationSlotView` renders `CategoryCardView` (with the gold `WordCountBadge`, `2 / 5`) inside a `Pressable` that is also the drop zone. Assigned words are not drawn; only the count changes.
- On a successful drop the drag ghost is removed at once (`finishDrag`: `update(null)`); there is no fly-to-target animation. So the count changes in the same render the ghost disappears.
- Motion today uses React Native's core `Animated` with the native driver (`CardEnter`, `CategoryCelebration`, `FeedbackBanner`); drag uses Reanimated. Every animation is skipped under Reduce Motion (`useReducedMotion`), and `motion.test.tsx` spies on `Animated.timing` to test it.
- The foundation row is a horizontal `ScrollView` with no vertical padding. iOS clips its content, so anything that grows the card past its slot is cut off at the top and bottom.

## 2. Decisions

### 2.1 When it plays

| Event | Pulse? | Why |
|---|---|---|
| Correct word, category still open | **Yes** | the feature |
| Correct word stack (2+ words at once) | Yes, once | one action, one pulse; the count jumps by the stack size |
| Correct word that completes the category | No | the card leaves the board; the celebration banner and `success` haptic cover it |
| Incorrect association (charge or free) | No | the word did not join; hint + `warning` haptic stay as they are |
| Rejected move (empty slot, cap, out of moves) | No | nothing happened |
| Category activation into an empty slot | No | out of scope (could be a follow-up) |
| Undo of an assignment, restart, load, reload | No | not a word joining |
| Reduce Motion on | No | count still updates; same as every other animation |

Tap and drag both build the same action through `runOperation`, so both get the pulse (`docs/game-rules.md` §5.6 already promises identical feedback).

### 2.2 Animation style (decided 2026-12-10: both, picked by an option)

| Choice | What it looks like |
|---|---|
| **Dip and pop** (default) | The category card dips to 94% and springs back to 100% (about 300 ms, no overshoot); at the same time the gold count pill pops to 1.3× and settles |
| **Gold glow** | A gold ring flashes on the card's edge and fades (about 400 ms), plus the same pill pop |

Both stay inside the slot, so the foundation `ScrollView` clips nothing and the layout does not move. A scale-up bounce is ruled out for that reason.

New development option, its own **Motion** section on the Options screen (`docs/game-rules.md` §12.4):

| Section | Row | Key | Values | Default | Value text |
|---|---|---|---|---|---|
| Motion | Word joins category | `joinAnimation` | `dip` / `glow` | `dip` | "Dip and pop" / "Gold glow" |

- A choice option like `undoMode`: `AppOptions`, `DEFAULT_APP_OPTIONS`, `CHOICE_OPTIONS`, `ChoiceOptionKey`, labels and choice texts in `strings.options`. Read field by field, so the options entry stays version 1. A release build uses `dip`.
- `GameScreen` reads it from `useAppOptions()` at render (like the drag config) and passes it down to the slots; a change applies from the next pulse.

### 2.3 Haptics

No new haptic. The existing `move` impact fires in the same render as the pulse, so the tap and the motion land together. Completion keeps `success` only. Incorrect associations keep `warning` and get no pulse.

### 2.4 Where the code goes

- **State (`useGame`):** a `pulse: { id: number; slotIndex: number } | null`, like `celebration`. `runOperation` learns the slot of an `ASSIGN_WORD` action (a helper next to `appliedCueOf`) and sets a new `id` when the result is `APPLIED`. It is reset with the rest of the per-session state on load and reload, and cleared by restart and undo.
- **View model:** `selectGameViewModel(state, level, { selection, pulse })` adds `pulseKey: number | null` to `FoundationSlotViewModel` (the pulse id on that slot, otherwise `null`). Pure and unit-tested; components stay rule-free.
- **Component:** a small `FoundationPulse` wrapper (`components/foundation-pulse.tsx`, core `Animated`, native driver) inside the slot's `Pressable`, around `CategoryCardView`. It plays when `pulseKey` changes to a new non-null value and **never on mount**, so a slot that switches from empty to active, or a new category in a reused slot, does not replay an old pulse. The pill pop is passed down as `pulseKey` on `CategoryCardView` → `WordCountBadge`.
- **Drag:** the drop zone measures the outer `Pressable`, which is never transformed, so a drag that starts during a pulse still hits the right zone. The pulse does not hold the busy guard; input stays free.
- **Accessibility:** no change. VoiceOver already reads the new count in the slot label; no extra announcement.

## 3. Work packages (TDD through `/tdd-cycle --layer presentation`)

- **WP0 — Open the phase.** Commit this plan as `docs/category-pulse-plan.md`, add it to `LINE_BUDGETS` and `OPEN_PHASE_PLANS` in `tests/architecture/docs.test.ts`. Docs: `docs/game-rules.md` §8.2 (after the match steps: the slot's category card pulses unless the word completes it; none under Reduce Motion), §5.6 (pulse in the identical-feedback list) and §12.4 (Motion section and row); `docs/ui.md` §3 (`FoundationPulse` in the tree and motion note) and §4 (`useGame` pulse, `pulseKey` on the slot view model).
- **WP1 — The option.** `joinAnimation` in `app-options.ts` (default, choice list, per-field read of a bad value) and the Motion section row in `options-view-model.ts` with its strings. Tests in `tests/application/options/` and `tests/presentation/` (options view model). Suites: `test:application`, `test:presentation`.
- **WP2 — When it plays.** View-model tests (`pulseKey` only on the pulsed slot, `null` elsewhere and without a pulse). Hook and screen tests in `tests/presentation/ui/game/foundation-pulse.test.tsx`: tap assignment and drag drop pulse the right slot; a word stack pulses once; a new assignment gets a new key; no pulse for completion, incorrect association (charge and free), rejection, activation, undo; restart and reload clear it. Suite: `test:presentation`.
- **WP3 — The motion.** `FoundationPulse` (dip or glow, from a `style` prop that `GameView` passes from the option) and the pill pop, in `tests/presentation/ui/board/motion.test.tsx`: animates when the key changes, with the dip or the glow per style; not on mount (also with a non-null key); not again on a re-render with the same key; not under Reduce Motion. Suite: `test:components`.
- **Gate.** `npm run test:coverage`, `typecheck`, `lint`; Phase 21 row in `docs/history.md`; AGENTS.md status; delete the plan and its `docs.test.ts` entries. **iPhone check in Expo Go:** both styles, switched on the Options screen; pulse on tap and on drop, feels in sync with the move haptic, no clipping at the top or bottom of the foundation row, no pulse on a wrong word or on completion, nothing moves with Reduce Motion on.

## 4. Risks

- **Timing on device:** 300 ms is a guess; tuned at the device check (a development option is possible but not planned).
- **Fast play:** a second assignment to the same slot during a pulse restarts it from the current value (`stop()` then start), so it never stacks or jumps.
