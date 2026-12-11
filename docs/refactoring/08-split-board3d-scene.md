# Guide 08 (M2): Split 985-LOC `board-scene.ts` into Cohesive 3D Modules

- **Priority:** Medium (reduces largest file in the repo from 985 LOC into ~200–300 LOC modules)
- **Complexity:** Medium (~0.5–1 day)
- **Layers:** `presentation` (`board3d`)
- **Dependencies:** [Guide 02](02-board3d-lifecycle-and-gpu.md) (C2 — ideally implemented right after or combined with C2's scene-scoped GPU work)
- **Test commands:** `npm run test:fast`, `npm run test:presentation`

## Problem & Current State

- `src/presentation/board3d/board-scene.ts` is **985 lines** — the single largest file in the repository — combining 6 responsibilities:
  1. Toy-box arena geometry, lighting, and palette (`lines 70-274`)
  2. Card 3D kit, deck stack, rounded-rect markers, and `syncPlaces` (`lines 276-366, 510-550, 617-672`)
  3. Card face text layout (`lines 369-438`)
  4. Layout-diff → animation state transitions (`lines 444-468, 674-741`)
  5. Drag carry & velocity tilt (`lines 743-792`)
  6. Confetti/dust/ring VFX and per-frame update loop (`lines 603-615, 794-935`)
- `syncPlaces` builds a cache key via `JSON.stringify([next.cardSize, next.drawPile.rect, hasDeck, emptySlots])` on every `sync()` (`line 661`).
- `word-mesh.ts:9` uses `require('../../../assets/fonts/droid-sans-bold.typeface.json')` instead of the `@/assets/` path alias configured in `tsconfig.json`.

## Target Design & Implementation Steps

Refactor `src/presentation/board3d/` into four focused, pure-Three.js modules while keeping `createBoardScene`'s public `BoardScene` interface intact:

1. **`src/presentation/board3d/arena.ts` (~160 LOC):**
   - `ARENA` palette, `buildArena(region: Size): Group`, `disposeArena(group: Group): void`.
2. **`src/presentation/board3d/card-kit.ts` (~170 LOC):**
   - `createCardMaterials()` + `disposeCardMaterials()` (scene-scoped materials from Guide 02).
   - `createCardKit(size: CardSize)`, `disposeCardKit(kit)`, `shellOf(kit, materials)`, `bodyMaterialOf(placement, materials)`.
   - `markerGeometry(size)`, `createDeckGroup(rect, kit, materials)`, `createMarkerMesh(rect, markerMaterial)`.
   - Replace `JSON.stringify(...)` in `syncPlaces` with a lightweight deterministic string key (e.g., `${size.width}x${size.height}|${hasDeck ? 1 : 0}|${emptySlots.map((s) => s.slotIndex).join(',')}|${drawRect.x},${drawRect.y}`).
3. **`src/presentation/board3d/card-face.ts` (~150 LOC):**
   - `buildWords(words, placement, size, wordMeshes)` and `addFaceWords(...)` + `releaseWordMeshesIn(...)`.
   - Uses `createWordMeshCache(font)` from `word-mesh.ts`.
   - In `word-mesh.ts`, switch the font load from `require('../../../assets/...')` to a typed static import `@/assets/fonts/droid-sans-bold.typeface.json` (verify Jest & Metro handle JSON import cleanly; if `tsc` requires `resolveJsonModule` — already inherited from `expo/tsconfig.base` — confirm with `npm run typecheck` and `npm run test:fast`).
4. **`src/presentation/board3d/board-scene.ts` (~320 LOC):**
   - Coordinates `CardEntry` map, `sync`, `carry`, `release`, `burst`, `dustPuff`, `update`, `isIdle`, `setRegion`, and `dispose`.
   - Optionally reuse a shared template material or lightweight pool for `dustPuff` if profiling shows GC churn (keep simple unless needed).

## Files to Create / Modify

- **Create:** `src/presentation/board3d/arena.ts`
- **Create:** `src/presentation/board3d/card-kit.ts`
- **Create:** `src/presentation/board3d/card-face.ts`
- **Modify:** `src/presentation/board3d/board-scene.ts`
- **Modify:** `src/presentation/board3d/word-mesh.ts`
- **Verify:** `tests/presentation/board3d/board-scene.test.ts`, `tests/presentation/board3d/word-mesh.test.ts` (all existing tests pass; add targeted unit tests for extracted helpers if helpful)

## Documentation Updates

- `docs/ui.md` §9: Update the `board-scene.ts` bullet to list `arena.ts`, `card-kit.ts`, `card-face.ts`, and `board-scene.ts` (keep within line budget).

## Verification & Acceptance Criteria

- [ ] No file under `src/presentation/board3d/` exceeds ~350 LOC.
- [ ] `npm run test:fast` (which runs `tests/presentation/board3d`), `npm run test:presentation`, `npm run typecheck`, `npm run lint`, and `npm run test:coverage` pass.
- [ ] **Android Expo Go check:** Load a 3D Easy and Hard game; verify arena walls/toys, card backs/faces/strips, draw-pile deck, empty slot markers, flights, flips, dust puffs, and category burst confetti look identical to before.
