# Guide 02 (C2): Harden `Board3DView` Lifecycle & Scene-Scoped GPU Resources

- **Priority:** Critical (battery, stability, GL context safety, drag correctness)
- **Complexity:** Medium (~1 day)
- **Layers:** `presentation` (`board3d`)
- **Dependencies:** None (pairs cleanly with [Guide 08](08-split-board3d-scene.md))
- **Test commands:** `npm run test:fast`, `npm run test:presentation`

## Problem & Current State

1. **Unconditional 60fps `requestAnimationFrame` loop (`src/presentation/board3d/board-3d-view.tsx:176-195`):** Runs continuously even when the app is backgrounded (`AppState !== 'active'`), when a modal covers the board, or when no animation is playing.
2. **Module-global Three.js GPU objects (`board-scene.ts:296-303, 327-332`, `word-mesh.ts:20-23`):** `MATERIALS`, `MARKER_MATERIAL`, and `word-mesh.ts`'s `geometries`/`useCounts`/`materials` Maps are module-level singletons. They are created at import time, never fully disposed, leak `useCounts` across tests if `dispose()` is skipped, and are reused across distinct `expo-gl` / `WebGLRenderer` lifetimes when leaving and re-entering a game.
3. **Missing mid-drag cancellation & tap blocking (`board-3d-view.tsx:272-301`):**
   - No `AppState` listener to cancel an active drag on background.
   - No `useEffect` cancelling an active drag when `dragBlocked` turns `true` or when `dragResetKey` (`levelId`) changes (`Board3DViewProps` does not accept `dragResetKey`).
   - `useTapGesture` lacks `enabled: !dragBlocked`.
4. **Init race & drop animation hiccup:**
   - `layoutRef.current` / `viewRef.current` are synced inside `useEffect` (`board-3d-view.tsx:105-108`), so if `onContextCreate` runs before that effect flushes, `startScene()` bails out and `sceneRef.current` remains `null`.
   - `handleDragEnd` (`board-3d-view.tsx:251-261`) calls `sceneRef.current?.release(now())` synchronously before awaiting `onCardDrop(destination)`, briefly flying moved cards back toward their old slot before `sync()` redirects them.

## Target Design & Implementation Steps

### 1. Scene-Scoped GPU Resources
- Move `MATERIALS` and `MARKER_MATERIAL` into a factory inside `createBoardScene` (disposed inside `scene.dispose()`), rather than allocating them at module import time.
- Replace module-global `geometries`/`useCounts`/`materials` in `src/presentation/board3d/word-mesh.ts` with a `createWordMeshCache(font: Font)` factory returning `{ create, release, dispose }`.
  - Keep `loadWordFont()` cached (plain JS parsed JSON font data has no GL state), or inject `font` as today.
  - Each `BoardScene` creates its own word-mesh cache and disposes all remaining geometries and materials in `scene.dispose()`.
  - If existing unit tests import `createWordMesh` / `releaseWordMesh` directly, either update `tests/presentation/board3d/word-mesh.test.ts` to test `createWordMeshCache(font)` directly (cleaner, zero cross-test state leakage) or keep a thin wrapper only if needed.

### 2. Race-Free Initialization & `AppState`-Aware Render Loop
- Add `isIdle(): boolean` to `BoardScene`: returns `true` when `carried === null`, `shake === null`, `particles.length === 0`, `faders.length === 0`, and no card entry has an active `flight`, `landing`, `flip`, or non-settled ease position.
- In `Board3DView`:
  - Assign `layoutRef.current = layout` and `viewRef.current = view` synchronously (or start the scene inside a `useEffect` that watches `[layout, view, glReady]` so `startScene()` always runs once both GL context and initial layout exist).
  - Track `appActiveRef` with `AppState.addEventListener('change', ...)`. When leaving `'active'`:
    - Cancel the pending `requestAnimationFrame` handle.
    - Cancel any active drag (`handleDragCancel()`).
  - When returning to `'active'`: resume rendering.
  - **Idle-sleep behavior (Minor Verification Point):**
    - Schedule a frame whenever `scene.sync`, `carry`, `release`, `burst`, `setRegion`, or `AppState` resume occurs.
    - In `render()`, only schedule the next `requestAnimationFrame` if `!scene.isIdle()` **or** `showFps` is enabled (confirm preference: sleeping even with `showFps` vs. keeping continuous ticks when `showFps` is shown so the dev FPS badge reads live framerate). Either way, **always** stop the loop when `AppState !== 'active'`.

### 3. Drag Cancellation, Tap Guard & Smooth Drop Settlement
- Add `readonly dragResetKey?: string` to `Board3DViewProps` and pass `dragResetKey` from `GameView` / `GameBoard3D`.
- Add `useEffect` matching `DragProvider` (`drag-context.tsx:257-262`): when `dragBlocked` turns `true` or `dragResetKey` changes while `dragRef.current !== null`, call `handleDragCancel()`.
- Pass `enabled: !dragBlocked` to `useTapGesture`.
- In `handleDragEnd`:
  - Clear `dragRef.current`, notify `onDraggingChange?.(false)`, and `await onCardDrop?.(destination)`.
  - If the result is `'moved'`, let the subsequent `scene.sync(layout, now())` smoothly fly/settle the carried cards directly to their new positions (clear `entry.carried` on sync or release only when `result !== 'moved'`). If `result !== 'moved'`, call `sceneRef.current?.release(now())` to snap cards back.

## Files to Modify

- `src/presentation/board3d/word-mesh.ts`
- `src/presentation/board3d/board-scene.ts`
- `src/presentation/board3d/board-3d-view.tsx`
- `src/presentation/components/game-view.tsx` (pass `dragResetKey` to `Board3DView`)
- `tests/presentation/board3d/word-mesh.test.ts`
- `tests/presentation/board3d/board-scene.test.ts` (add `isIdle()` & cross-scene isolation tests)
- `tests/presentation/ui/board3d/board-3d-view.test.tsx` (add AppState pause, mid-drag cancel on block/reset, tap-when-blocked, and drop-settlement tests)

## Documentation Updates

- `docs/ui.md` §9: Note that the 3D render loop pauses on background (and sleeps when idle) and that GPU resources are scoped per scene.

## Verification & Acceptance Criteria

- [ ] `npm run test:fast` and `npm run test:presentation` pass.
- [ ] New tests verify:
  - Creating and disposing two `BoardScene` instances back-to-back shares no mutable GPU materials/geometries.
  - `AppState` `'background'` stops `requestAnimationFrame` and cancels an active drag.
  - Opening a modal (`dragBlocked={true}`) or changing `dragResetKey` mid-drag cancels the drag and resets `dragging`.
  - Tapping while `dragBlocked={true}` fires no board callbacks.
  - Dropping onto a valid target does not snap cards backward before flying to the destination.
- [ ] **Android Expo Go checks (physical device):**
  - Open a 3D game, switch apps / lock screen, return to Expo Go: board renders cleanly with no black screen or GL crash.
  - Exit game → start a new game → switch Options Board `3D → Classic → 3D`: word meshes and card materials render cleanly every time.
  - Drag a card onto a valid column/foundation slot: smooth flight with no brief reverse twitch.
  - Verify dev FPS badge behavior matches the chosen idle-sleep option.
