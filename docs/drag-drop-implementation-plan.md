# Phase 9 — Drag-and-drop implementation plan

**Status:** Complete (WP0 to WP7). The iPhone check in Expo Go passed (reported by Erik, 2026-12-03). The Gesture Handler `ScrollView` swap was not needed.

**Goal:** Add drag-and-drop as a second way to make the moves a tap already makes. Tap-to-select and tap-to-destination stay unchanged and remain the accessible path.

Drag is presentation-only. `src/domain`, `src/application` and `src/infrastructure` do not change. A drop builds the same `GameAction` a tap would (`MOVE_TABLEAU_STACK`, `MOVE_WASTE_TO_TABLEAU`, `ACTIVATE_CATEGORY` or `ASSIGN_WORD`) and runs it through the existing `runOperation`. Move costs, rejections, banners, haptics, celebration and autosave therefore stay identical.

`react-native-gesture-handler` `~3.3.0` and `react-native-reanimated` `4.7.1` (with `react-native-worklets` `0.13.0`) are installed, ship in Expo Go for SDK 58, and are not used in `src/` yet. No new dependency and no development build are needed.

## Decisions

| Topic | Decision |
|---|---|
| Start of a drag | Immediate pan after a short movement (about 6–8 pt, fixed by the WP1 prototype). No long-press. |
| What can be lifted | The face-up waste top card, or a face-up tableau card for which `getMovableTableauStack` returns ok (it carries the cards above it). Face-down, foundation and draw-pile cards are never draggable. A drag that fails this check does not start, with no haptic. In play every face-up stack is single-category (`docs/game-rules.md` §6.1 rule 10), so this check is a safeguard. |
| Hover feedback | None. No zone is highlighted while dragging. |
| Rejected drop | Snap back, warning haptic and the same banner a tap shows. Costs 0. |
| Incorrect word | Snap back (the card stays in place), warning haptic, the "does not belong" banner. Costs 1. |
| Drop on nothing or on the source column | Snap back silently. No dispatch, costs 0, nothing saved. |
| Hit point | The centre of the grabbed card, not the fingertip. |
| Scroll during a drag | All four board ScrollViews get `scrollEnabled={false}` while a drag is active. This also keeps measured zone rects valid. |
| Accessibility | Labels, hints and `destinationHint` are unchanged. VoiceOver keeps using taps; do not rely on VoiceOver double-tap-and-hold for drag. VoiceOver custom actions ("Move to column 3") are deferred. |

## How a drag works

1. **Lift.** A pan on a draggable card activates. `useGame.beginDrag(cardId)` applies the `pressCard` guards, sets the existing `Selection` from `locateSelection` (gold ring, `haptics.select()`), and returns the carried card ids, or null to refuse.
2. **Carry.** Every drop zone is measured once with `measureInWindow`. The originals stay in layout at opacity 0, so columns do not jump. A `DragLayer` at the `GameView` root draws a ghost of the carried cards that follows the finger on the UI thread; being at the root avoids clipping by the horizontal ScrollViews.
3. **Drop.** On release the layer hit-tests the centre of the grabbed card against the zones and calls `useGame.dropCard(destination | null)`. Because the selection is already set, a drop is exactly `pressColumn` / `pressFoundationSlot` through the shared `destinationAction`.
4. **Land or snap back.** `dropCard` resolves to a `DropResult`:

| Result | Engine outcome | Cost | Player sees |
|---|---|---|---|
| `moved` | `APPLIED` or `CATEGORY_COMPLETED` | 1 | Card lands; move haptic, or celebration on category completion |
| `incorrect` | `INCORRECT_ASSOCIATION` | 1 | Snap back; warning haptic; banner |
| `rejected` | Rejection code | 0 | Snap back; warning haptic; banner |
| `cancelled` | Not dispatched | 0 | Snap back silently |

## Work packages

Docs first, then tests, then code (AGENTS.md workflow). Each package ends green on its suite.

### WP0: Docs

- **`docs/game-rules.md`:** remove drag from §13. Add an "Input" note to §5:
  - Lift sources: the face-up waste top card, or a movable face-up tableau stack.
  - Drop targets: a tableau column (any card in it, or the empty column) and a foundation slot.
  - A drop is the same action as the equivalent tap, with the same cost and feedback.
  - Releasing over no target or over the source column snaps the card back and costs 0.
- **`docs/implementation-plan.md`:** add `### Phase 9 — Drag-and-drop` (Goal, Tasks, Deliverables, Gate). Update the Interaction row (line 84), the Deferred list (line 709), and the Risks row (line 678): enter and celebration animations use RN `Animated`; drag uses Gesture Handler and Reanimated.
- **`AGENTS.md`:** change the UI bullet to "tap-first, plus drag"; add `tests/components/phase-9/` and `tests/unit/presentation/drag/` to the suite table.
- **`README.md`:** update "How to play" (lines 66–67).

### WP1: Read the docs, set up, prototype on device

- Fetch the docs before writing code (see References). Record the exact API names in the Phase 9 section:
  - Gesture Handler 3: `usePanGesture` and `GestureDetector`, ScrollView relations (`simultaneousWith`, `requireToFail`, `block`), and the Jest utilities (`jestSetup`, `fireGestureHandler`, `getByGestureTestId`, `createGestureController`). Callbacks are `onActivate`, `onUpdate`, `onDeactivate`, and `onFinalize` (with `event.canceled`). `Gesture.Pan()` examples are v2 and do not apply.
  - Reanimated 4: `useSharedValue`, `useAnimatedStyle`, `withTiming`, `useReducedMotion`, `scheduleOnRN` (from `react-native-worklets`), and the Jest setup.
- `src/app/_layout.tsx`: wrap the tree in `GestureHandlerRootView` (`style={{ flex: 1 }}`), outside `SafeAreaProvider`.
- Jest:
  - add `react-native-gesture-handler/jestSetup.js` and the Reanimated setup the docs give;
  - check whether the `jest-expo` preset's `transformIgnorePatterns` already cover these packages; if not, add them as one combined regex;
  - wrap `TestSafeArea` (`tests/components/test-utils.tsx`) in `GestureHandlerRootView` (the root-view-check opt-out only exists from 3.5);
  - add a smoke test that a `GestureDetector` renders.
- Run `npx expo install --check`, and confirm Expo Go still loads on the iPhone.
- **Throwaway prototype on the iPhone.** A pan on a face-up card must:
  - win over each of the 4 ScrollViews (`game-view.tsx:87`, `foundation.tsx:36`, `tableau.tsx:31`, `waste-pile.tsx:45`), while empty felt, face-down cards and gaps still scroll;
  - cancel the `Pressable`, so a drag never also counts as a tap;
  - leave taps feeling the same.

  This fixes the minimum distance and the relations. Fallbacks: if the RN `Pressable` and the pan conflict, use Gesture Handler's `Pressable` or compose a tap gesture with the pan through `useExclusiveGestures`; if scrolling long columns becomes too hard, add a hold of about 150 ms before activation. **Stop here and report the findings before WP2.**

### WP2: Shared destination mapping (refactor)

- Move `Destination` and `destinationAction` from `game-view-model.ts:85-119` into `src/presentation/models/destination.ts` and export them.
- Use them in `isValidDestination`, `pressColumn` (`use-game.ts:420`) and `pressFoundationSlot` (`:447`).
- Unit tests in `tests/unit/presentation/destination.test.ts`: each selection kind × tableau or foundation target; the source column returns null; a category card gives `ACTIVATE_CATEGORY`, a word card `ASSIGN_WORD`.
- Phase 7 and Phase 8 tests stay green without changes.

### WP3: Pure hit-testing (TDD)

- `src/presentation/drag/drop-zones.ts`: `type DropZone = { destination: Destination; rect: Rect }` and `findDropTarget(point, zones): Destination | null`.
- A tableau column zone extends down to the bottom of the tableau. Zones do not overlap.
- Clip each zone's rect to the visible bounds of its ScrollView, so a slot or column scrolled out of view cannot be hit (for example a foundation slot scrolled up under the header).
- Tests in `tests/unit/presentation/drag/`: inside, on the edge, outside, clipped. `fast-check` properties: a point inside exactly one rect returns its destination; a point outside every rect returns null; the result does not depend on zone order.

### WP4: Selector and hook (TDD)

- **Selector** (`game-view-model.ts`): add `draggable` per card (status PLAYING, face-up, and waste top or `getMovableTableauStack` ok) and `dragStackCardIds` (the card and every card above it). Tests: face-up top card, valid stack start, face-down card, waste top vs buried waste, non-PLAYING status.
- **`useGame`:**
  - `beginDrag(cardId): readonly CardId[] | null`: the `pressCard` guards (`use-game.ts:356-373`) plus `draggable`. Replaces any tap selection.
  - `dropCard(destination | null): Promise<DropResult>`:
    - null or the source column: clear the selection, return `cancelled`.
    - Otherwise `destinationAction`, then `runOperation`.
    - `runOperation` (`use-game.ts:287-347`) returns `GameSessionActionResult | null` instead of `undefined`. Null (session busy or replaced) maps to `cancelled`, and the selection is cleared, because the early return skips the `finally`.
    - Map the outcome: `APPLIED` / `CATEGORY_COMPLETED` → `moved`, `INCORRECT_ASSOCIATION` → `incorrect`, a rejection → `rejected`.
  - `cancelDrag()`: clear the selection, no dispatch.
- Tests in `tests/components/phase-9/use-game-drag.test.tsx`, reusing `phase-7/test-services` (`makeServices`, `makeWrapper`): each of the four results, the move counter, autosave on applied drops only, the busy guard, no drag when out of moves or after completion, selection cleared after every drop.

### WP5: Drag runtime

New files in `src/presentation/drag/`:

- **`drag-context.tsx` (`DragProvider`, inside `GameView`):** zone registry keyed by destination; an injectable measurer (tests register fixed rects); the active drag (source card, carried view models, shared values for translation and origin); `isDragging`, which drives `scrollEnabled` on the 4 ScrollViews.
- **`use-drop-zone.ts`:** returns a ref for a target view and registers it. Attach it to the whole `TableauColumnView` (also when empty) and to the root of `FoundationSlotView`.
- **`draggable-card.tsx`:** wraps `CardView` in a `GestureDetector` with `usePanGesture`, enabled when `draggable && !busy`. Callbacks are worklets: `onUpdate` writes shared values on the UI thread; `onActivate` and `onDeactivate` call `beginDrag` and the drop on the JS thread through `scheduleOnRN`; `onFinalize` with `canceled` cancels. Shared values use `.get()` / `.set()` because the React Compiler is on (`app.json`). Test ID `drag-card-<id>` for `getByGestureTestId`.
- **`drag-layer.tsx`:** an absolutely positioned, `pointerEvents="none"` layer at the `GameView` root.
  - Ghost: the carried cards drawn with `CardView` and the column offsets from `tableau-column-view.tsx`, positioned at the measured origin plus the translation, with the gold ring, a stronger shadow and scale 1.05.
  - Snap-back: `withTiming` over 180 ms (matching `card-enter.tsx`) back to the origin, then the originals reappear. Instant with Reduce Motion (`hooks/use-reduced-motion.ts`).
  - On `moved`, the ghost stays until the new state renders, then disappears in the same frame. Landed cards skip the `CardEnter` fade, which would otherwise replay because they remount in a new column (add a skip option to `card-enter.tsx`).

Wiring:

- `game-view.tsx`: mount `DragProvider` and `DragLayer`; set `scrollEnabled` from `isDragging`; new props `onCardDragStart` and `onCardDrop`.
- `tableau.tsx`, `tableau-column-view.tsx`, `waste-pile.tsx` (top card only, `isTop`), `foundation.tsx`, `foundation-slot-view.tsx`: pass the callbacks through, wrap draggable cards, attach drop zones, hide carried originals.
- `game-screen.tsx`: map `beginDrag` and `dropCard` next to `onCardPress`.
- `strings.ts` (lines 77 and 85): the How-to-play text mentions dragging. Keep `selectCardHint` unless VoiceOver testing shows a drag hint helps.
- Components only report the card and the destination. The hook and the engine decide.

### WP6: Edge cases

- If the WP1 relations need it, swap to Gesture Handler's `ScrollView` and apply them.
- Cancel an active drag when the app goes to the background (`AppState`), when an overlay or modal opens, or when the level reloads.
- One drag at a time; ignore a second finger.
- `measureInWindow` is asynchronous. A drop that arrives before the zones are measured is `cancelled`.

### WP7: Component tests and QA gate

Drive gestures with the Gesture Handler Jest utilities and fixed zone rects. Mock `@/presentation/haptics` as `phase-8/haptics.test.tsx` does.

- `tests/components/phase-9/drag-and-drop.test.tsx`:
  - tableau card to another column; a multi-card stack; waste top to a column;
  - category card to an empty slot; word card to a slot, correct and incorrect (incorrect costs 1 and shows the banner);
  - illegal drop: costs 0, banner, snap-back, originals restored;
  - drop on nothing or on the source column: no dispatch, nothing saved;
  - face-down card is not draggable; dragging disabled while busy, out of moves, or after completion;
  - a drag replaces the tap selection; a tap still selects and moves;
  - ScrollViews disabled during a drag and re-enabled after;
  - Reduce Motion makes snap-back instant;
  - select haptic on lift; move or warning haptic exactly once on drop.
- `tests/components/phase-9/full-game-drag.test.tsx`: level 1 completed using only drags, modelled on `phase-7/full-game.test.tsx`.
- Update the Phase 9 status in `docs/implementation-plan.md` (header status and §3 "Current repository state").

## Verification

- **During development:** the narrowest suite, usually `npm run test:presentation`. After changing `tests/setup.ts` or `jest.config.js`: `npm run test:fast`.
- **At the end, once:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:coverage` (presentation ≥ 80), `npx expo-doctor`, `npx expo export --platform ios`.
- **iPhone in Expo Go:**
  - drag a single card, a 3-card stack and the waste top; drop on an empty column; activate a category and assign a word by drag;
  - a wrong word snaps back and costs one move; an illegal drop snaps back and costs nothing;
  - all 4 ScrollViews still scroll from non-draggable areas; 7 columns on level 3; long columns;
  - a drag never also counts as a tap; the tap flow is unchanged;
  - Reduce Motion; VoiceOver taps and hints unchanged;
  - background the app mid-drag and resume;
  - kill and relaunch after a drag move to confirm autosave restored it.
- Record the device check in the Phase 9 section, as Phase 8 did.

## Risks

| Risk | Mitigation |
|---|---|
| Drag and scroll conflict | Device prototype in WP1 before building on it; `scrollEnabled={false}` during drags. |
| Jest setup for Gesture Handler and Reanimated | Follow the current docs in WP1; smoke test before any feature test. |
| Stale or off-screen zone rects | Measure at drag start; clip to the ScrollView viewport; scroll disabled during the drag. |
| Drag path diverges from tap rules | One shared `destinationAction`; the drop goes through `runOperation`. |
| Landing flicker | Ghost held until the new state renders; `CardEnter` skipped for landed cards. |

## Out of scope

Hover highlights, VoiceOver custom actions, auto-scroll near screen edges, dragging cards out of the foundation (forbidden by the rules), and drag-to-draw from the draw pile.

## References

- Expo SDK 58: https://docs.expo.dev/versions/v58.0.0/ and https://docs.expo.dev/versions/v58.0.0/sdk/gesture-handler/
- Gesture Handler: [upgrading to 3](https://docs.swmansion.com/react-native-gesture-handler/docs/guides/upgrading-to-3/), [Reanimated interactions](https://docs.swmansion.com/react-native-gesture-handler/docs/fundamentals/reanimated-interactions), [gestures and ScrollView](https://docs.swmansion.com/react-native-gesture-handler/docs/guides/gestures-and-scrollview), [testing](https://docs.swmansion.com/react-native-gesture-handler/docs/guides/testing)
- Reanimated 4: the Jest setup and `withTiming` pages, found through the Reanimated docs site.
