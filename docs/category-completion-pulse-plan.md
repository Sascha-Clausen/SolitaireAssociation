# Phase 23 — Pulse the category card before a completed category leaves (plan)

**Status:** Draft, waiting for Erik's approval. Banner timing decided 2026-12-10: at once, with the pulse. Phase 22 (Sound effects, PR 45) is merged; no phase is open.

**Goal:** When a word (or word stack) completes a category, the category card stays in its slot for one beat, plays the same foundation pulse a joining word gets (the **Word joins category** style: Dip and pop or Gold glow), and then leaves the board. The completion animation sits behind one seam in the source, so a dedicated completion animation can replace it later by editing one file. Presentation only: no engine, generator, save or option change.

## 1. What the code has today

Checked on `master` (e9828bb).

- The reducer completes the category in the same action (`docs/game-rules.md` §8.3): the slot is empty in the returned `GameState`, and the outcome is `CATEGORY_COMPLETED`. The slot's view model turns `isEmpty: true` in the same render, so `FoundationSlotView` switches to its empty branch and `FoundationPulse` unmounts.
- `useGame.runOperation` sets `pulse` only for an `APPLIED` assignment (§8.2: "A word that completes the category gets none"). On `CATEGORY_COMPLETED` it sets `celebration` (banner, cleared after 1.2 s, spoken by VoiceOver), plays the `category` sound (or `win`), and fires `haptics.success()`.
- `FoundationPulse` + `usePulse` play once per new `pulseKey`, never on mount, never under Reduce Motion. Durations live in the component (`DIP_MS` 300, `GLOW_MS` 400). The dip now scales to 75% (commit e9828bb); §8.2 and the Phase 21 history row still say 94%. WP0 fixes the doc.
- A level win shows `LevelCompletedOverlay` in the same render (`viewModel.isLevelCompleted`).
- Undo can take back the completing assignment: the category card returns to its slot with its words.

## 2. Decisions

### 2.1 What the player sees

1. The word lands. The slot keeps showing the category card, now at full count (`5 / 5`), and plays the completion animation; the count pill pops as it does today.
2. When the animation ends, the card leaves and the slot shows empty (instant, as today).

| Case | Behavior |
|---|---|
| Category completes, level goes on | Hold + animation, then empty slot |
| Word stack completes it | Same, once |
| The completing word wins the level | Hold + animation run under the win overlay, which appears at once as today. No delay of the overlay (could be a follow-up) |
| Reduce Motion on | No hold: the card leaves at once, exactly as today |
| Undo, restart, New level, reload, load | Never start a hold; any of them ends a running one at once |

### 2.2 Feedback timing

Success haptic, category (or win) sound, banner and VoiceOver announcement all stay **at the moment the word lands**, unchanged. They confirm the action; the hold is only how long the card is visible. The pulse is 300 to 400 ms, so the banner already overlaps it. Decided by Erik (2026-12-10): the banner appears at once, with the pulse.

### 2.3 Input during the hold

The hold is look only. The game state already has the slot empty and the move saved, so nothing waits on it.

- No busy guard: the player can keep tapping, drawing and dragging.
- The slot behaves as the empty slot it really is: a category card can be activated into it (tap or drop), and its VoiceOver label and hint are the empty slot's. The drop zone is the outer `Pressable`, which is never transformed.
- **Any next operation ends the hold** (`runOperation` clears it before it runs). So activating into the slot, undoing, or any other move shows the real state at once. A second completion in another slot starts its own hold and ends the first one.

### 2.4 The seam (one folder, one registry)

Every foundation slot animation lives in one folder, `src/presentation/components/foundation-motion/`, and one registry picks which animation plays for which event. Composition, not inheritance: React has no use for component inheritance, and AGENTS.md rules out classes without a concrete need.

```text
foundation-motion/
  slot-animation.ts   shared contract: SlotAnimationProps + usePulse (moved from hooks/)
  pulse.tsx           Dip and pop / Gold glow (today's FoundationPulse, moved and renamed)
  index.ts            the registry
```

```ts
// slot-animation.ts
export type SlotAnimationProps = {
  readonly playKey: number | null;   // a new key plays it
  readonly style: JoinAnimation;     // the Word joins category option
  readonly radius: number;
  readonly onDone?: () => void;      // called once when it ends
  readonly children: ReactNode;      // the category card
};

// index.ts — swap an entry here to change what plays
export const FOUNDATION_MOTION = {
  join: Pulse,       // a word joins an open category
  complete: Pulse,   // the last word completes it; the card leaves on onDone
} as const satisfies Record<string, ComponentType<SlotAnimationProps>>;
```

- `FoundationSlotView` imports only `FOUNDATION_MOTION`, never an animation file.
- A dedicated completion animation later is one new file in the folder (for example `burst.tsx`, same props) and one changed line: `complete: Burst`. A **Category completes** option would map its choices in the same registry.
- The hold lasts until `onDone`, not a fixed timer, so any length works. `usePulse` gains `onDone`, called from the `Animated.timing` end callback, and a `playOnMount` flag (2.5).
- Safety cap: `useGame` also ends the hold after `COMPLETION_HOLD_MAX_MS` (1500 ms), so the card can never get stuck if `onDone` is lost.

### 2.5 Where the code goes

- **`useGame`:** new presentation state `completing: { id: number; slotIndex: number; categoryId: CategoryId } | null`, set in `runOperation` on `CATEGORY_COMPLETED` for a word action (slot from `pulseSlotOf`), not under Reduce Motion (`useReducedMotion`). Cleared at the start of every `runOperation`, by `onCompletionDone(id)` (ignores a stale id), by the safety cap, and with the rest of the per-session state on load, reload and New level. Exposed as `completing` and `onCompletionDone`.
- **View model:** `selectGameViewModel(state, level, { selection, pulse, completing })`. For the completing slot, when the state slot is empty, it adds `completing: { key, categoryName, requiredCount }` to `FoundationSlotViewModel` (name and count from `state.categories`, which keeps completed categories). Every other field stays the empty slot's (`isEmpty`, label, hint, `validDestination`). Pure, unit-tested.
- **`FoundationSlotView`:** when `slot.completing` is set it renders the occupied look (category card at `requiredCount / requiredCount`, pill pop) inside `FOUNDATION_MOTION.complete`, keyed by the completion id and wired to the empty slot's press and accessibility props. The completing look is a fresh mount, so the complete entry **starts on mount** (unlike the join pulse, which never plays on mount): `usePulse` gains a `playOnMount` flag that only the complete path sets. A future animation gets the same contract: mounted = play, `onDone` = leave.
- **`GameView` / `GameScreen`:** pass `onCompletionDone` down like `joinAnimation`.

## 3. Work packages (TDD through `/tdd-cycle --layer presentation`)

- **WP0 — Open the phase.** Commit this plan as `docs/category-completion-pulse-plan.md`, add it to `LINE_BUDGETS` and `OPEN_PHASE_PLANS` in `tests/architecture/docs.test.ts`. Docs: `docs/game-rules.md` §8.2 (a completing word plays the same animation before the card leaves; correct the dip to 75%) and §8.3 (the card leaves after the animation; the state is already updated); `docs/ui.md` §3 (`foundation-motion/` and `FOUNDATION_MOTION` in the tree and motion notes) and §4 (`useGame` `completing`, slot `completing`).
- **WP1 — The hold.** View-model tests (completing look only on its slot, only while the state slot is empty, empty-slot label and hint kept). Hook and screen tests in `tests/presentation/ui/game/category-completion.test.tsx`: tap and drop completion hold the card at full count and then empty the slot on `onDone`; a word stack holds once; Reduce Motion gives no hold; any next action, undo, restart and New level end it; activation into the held slot shows the new category; a stale `onDone` is ignored; the safety cap ends it; haptic, sound and banner fire at once as before. Suite: `test:presentation`.
- **WP2 — The motion and the seam.** Move `FoundationPulse` and `usePulse` into `foundation-motion/` behind `FOUNDATION_MOTION` (a pure move first, tests green); then `usePulse` `onDone` and `playOnMount`; the complete entry plays the dip or glow per option on mount and calls `onDone` once at the end; not again on a re-render; the join pulse still never plays on mount. Tests in `tests/presentation/ui/board/motion.test.tsx` and `foundation-pulse.test.tsx`. Suite: `test:components`.
- **Gate.** `npm run test:coverage`, `typecheck`, `lint`; Phase 23 row in `docs/history.md`; AGENTS.md status; delete the plan and its `docs.test.ts` entries. **iPhone check in Expo Go:** both styles; completion by tap, by drop and by a word stack; the card dips or glows at `5 / 5` and then leaves; sound, haptic and banner feel right with it; playing fast right after a completion (activate into the same slot, undo) never shows a stale card; nothing held with Reduce Motion on.

## 4. Risks

- **Feel:** the banner and sound land while the card is still visible. If that reads wrong on device, move the banner to `onDone` (small change in `useGame`).
- **Win overlay** hides the last pulse. Accepted for now; delaying the overlay is a follow-up.
- **Remount jump:** the completing look replaces the active card in the same frame; if a join pulse is mid-dip on that slot (fast play), the card snaps to full size before the completion dip starts. Barely visible at 300 ms; checked on device.
