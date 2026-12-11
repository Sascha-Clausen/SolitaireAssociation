# Guide 03 (H1): Unify `useReducedMotion` & `useScreenReader` on Shared Accessibility Stores

- **Priority:** High (eliminates ~40+ redundant native OS subscriptions per board)
- **Complexity:** Low (~2–3 hours)
- **Layers:** `presentation` (`hooks`)
- **Dependencies:** None
- **Test commands:** `npm run test:presentation`, `npm run test:components`

## Problem & Current State

- `src/presentation/hooks/use-reduced-motion.ts` and `src/presentation/hooks/use-screen-reader.ts` are near-verbatim duplicates.
- Every component calling `useReducedMotion()` or `useReducedMotionAnswer()` — including every `CardEnter` (~36+ cards on a Hard board), every `FoundationPulse`, `FeedbackBanner`, `CategoryCelebration`, `DragLayer`, and `useBoardStyle` — fires its own `AccessibilityInfo.isReduceMotionEnabled()` native async call and registers its own `addEventListener('reduceMotionChanged', ...)` listener on mount.
- Newly mounted `CardEnter` instances default to `false` until their individual promise resolves, allowing a brief animation flash under OS Reduce Motion.

## Target Design & Implementation Steps

### 1. Create `src/presentation/accessibility-store.ts`
Build a small reusable external store factory compatible with `useSyncExternalStore`:
- `createAccessibilityFlagStore(query: () => Promise<boolean>, eventName: 'reduceMotionChanged' | 'screenReaderChanged')`
- Holds:
  - `value: boolean | null = null` (unknown until first platform answer or change event)
  - `started = false`, `changed = false` (preserves the existing guarantee that a change event arriving before the initial promise resolves is never overwritten)
  - `listeners = new Set<() => void>()`
  - `subscription: { remove(): void } | null = null`
- Lazily starts on the first subscriber (or via an explicit `start()` called in `src/app/_layout.tsx` so the answer is already warm before the first game screen mounts!).
- When the last subscriber unsubscribes, optionally keep or tear down the OS listener; expose a `resetForTests()` helper (or fresh store factory) so existing tests in `tests/presentation/ui/hooks/accessibility-answers.test.tsx` stay isolated and deterministic.

### 2. Re-Implement Both Hooks as Thin Wrappers
- `src/presentation/hooks/use-reduced-motion.ts`:
  - `useReducedMotionAnswer(): boolean | null` reads `reducedMotionStore` via `useSyncExternalStore`.
  - `useReducedMotion(): boolean` returns `useReducedMotionAnswer() === true`.
- `src/presentation/hooks/use-screen-reader.ts`:
  - `useScreenReaderAnswer(): boolean | null` reads `screenReaderStore` via `useSyncExternalStore`.
  - `useScreenReader(): boolean` returns `useScreenReaderAnswer() === true`.
- Exported hook names and return types remain **100% unchanged**, so zero UI component call sites need edits.

### 3. Warm on App Mount (Optional Enhancement)
- In `src/app/_layout.tsx`, call `warmAccessibilityFlags()` inside the startup `useEffect` alongside `configureAudio()` so `useBoardStyle()` (`auto`) has both answers ready immediately when the player opens a level.

## Files to Create / Modify

- **Create:** `src/presentation/accessibility-store.ts`
- **Create:** `tests/presentation/accessibility-store.test.ts`
- **Modify:** `src/presentation/hooks/use-reduced-motion.ts`
- **Modify:** `src/presentation/hooks/use-screen-reader.ts`
- **Modify:** `src/app/_layout.tsx` (optional warmup)
- **Update if needed:** `tests/presentation/ui/hooks/accessibility-answers.test.tsx` (ensure store reset in `beforeEach` / `afterEach`)

## Documentation Updates

- `docs/ui.md` §4: Mention that `use-reduced-motion.ts` and `use-screen-reader.ts` read shared external stores in `accessibility-store.ts` (one OS listener each).

## Verification & Acceptance Criteria

- [ ] Unit test verifies mounting 10 components using `useReducedMotion()` calls `AccessibilityInfo.isReduceMotionEnabled` and `addEventListener` **once**, not 10 times.
- [ ] Existing `tests/presentation/ui/hooks/accessibility-answers.test.tsx` passes (late initial answer never overwrites a newer change event).
- [ ] `npm run test:presentation` and `npm test` pass without cross-test pollution.
- [ ] **Android Expo Go check:** Toggle Android "Remove animations" (Reduce Motion) and TalkBack while in-app; verify `Auto` board switches cleanly and animations become instant.
