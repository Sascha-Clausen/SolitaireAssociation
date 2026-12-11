# Guide 06 (H4): Decompose `useGame`, Unify `GameView` Chrome & Move Modals to `GameScreen`

- **Priority:** High (biggest readability, testability, and agent-productivity win in presentation)
- **Complexity:** Medium (~1–1.5 days)
- **Layers:** `presentation`
- **Dependencies:** [Guide 04](04-domain-rejection-classification.md) (H2), [Guide 05](05-layer-boundaries-and-app-services.md) (H3)
- **Test commands:** `npm run test:presentation`, `npm run test:components`

## Problem & Current State

1. **826-line `useGame` god hook (`src/presentation/hooks/use-game.ts`):**
   - Owns 13 `useState`, 6 `useRef`, 5 `useEffect`, and 17 `useCallback` hooks in one file.
   - Resets 10 React states during render (`lines 281-294`) while deferring `selectionRef`/`busyRef` resets to `useEffect` (`lines 321-322`).
   - `beginDrag` (`line 638`) recomputes the entire `selectGameViewModel(state, loadedLevel, { selection: null })` synchronously just to find one card's `dragStackCardIds`, even though `getMovableTableauStack` already exists in `src/domain/rules/stack.ts`.
   - `pressCard` (`lines 557-571`) builds `MOVE_TABLEAU_STACK` and `MOVE_WASTE_TO_TABLEAU` inline instead of reusing `destinationAction`.
   - Calls `levels.list()` on **every** game load (`lines 325-337`), validating all 3 dormant shipped level JSON files even for generated `gen-*` games.
2. **453-line, 40-prop `GameView` (`src/presentation/components/game-view.tsx`) with duplicated HUD chrome & split modal ownership:**
   - `GameScreen` renders `restart-confirm-modal` and `new-level-confirm-modal`, while `GameView` renders `MenuModal`, `RulesModal`, `LevelCompletedOverlay`, and `OutOfMovesOverlay` via `GameOverlays`.
   - `GameBoard` (classic) and `GameBoard3D` (3D) duplicate the entire outer chrome (`GameHeader`, `board-area`, `FeedbackBanner`, `CategoryCelebration`, `GameActionBar`, `GameOverlays`) and the 5-term `blocked` boolean expression.

## Target Design & Implementation Steps

### 1. Extract Pure Feedback/Cue Policy (`src/presentation/game-feedback.ts`)
- Move `toFeedback`, `appliedCueOf`, `soundCueOf`, `soundCuesOf`, `pulseSlotOf`, and haptic-decision helpers into pure exported functions in `src/presentation/game-feedback.ts` (using `isMoveRejection` from Guide 04).
- Add fast, React-free unit tests in `tests/presentation/game-feedback.test.ts` (automatically included in `test:fast` if placed under `tests/presentation/models/` or added to the `test:fast` script in `package.json`).

### 2. Split `useGame` into Focused Hooks (Preserving `UseGameResult` API)
- **`src/presentation/hooks/use-game-session.ts`:**
  - Owns `sessionRef`, `loaded`, `error`, `busy`/`busyRef`, `canUndo`, `nextLevelId`, reload token, `AppState` background flush, and serialized `runOperation`.
  - Only calls `services.findNextShippedLevelId(levelId)` when `result.generation === null` (skips dormant shipped-level loading for generated games).
  - Resets `selectionRef` / `busyRef` cleanly without a render-vs-effect split window.
- **`src/presentation/hooks/use-game-interaction.ts`:**
  - Owns `selection` / `selectionRef`, `pressCard`, `pressColumn`, `pressFoundationSlot`, `beginDrag`, `dropCard`, `cancelDrag`.
  - Refactor `pressCard` to delegate cross-column moves to `destinationAction(state, current, { kind: 'tableau', columnIndex: targetColumn })`.
  - Refactor `beginDrag` to use `locateSelection(state, cardId)` + `getMovableTableauStack(state, ...)` (for tableau) or `[cardId]` (for top waste card) instead of recomputing `selectGameViewModel`.
- **`src/presentation/hooks/use-game.ts` (~150 LOC):**
  - Thin facade composing `useGameSession`, `useGameInteraction`, transient UI cues (`feedback`, `celebration`, `pulse`), and `createNewLevel`.
  - Keeps the exported `UseGameResult` type and behavior identical so existing hook tests pass unchanged.

### 3. Move All Modals & Overlays to `GameScreen`; Unify `GameView` Chrome
- Move `GameOverlays` (`MenuModal`, `RulesModal`, `LevelCompletedOverlay`, `OutOfMovesOverlay`) up into `GameScreen` alongside the two `ConfirmModal`s.
- Compute `dragBlocked` once in `GameScreen`:
  ```ts
  const dragBlocked =
    menuVisible ||
    rulesVisible ||
    restartConfirmVisible ||
    newLevelConfirmVisible ||
    viewModel.isLevelCompleted ||
    viewModel.isOutOfMoves;
  ```
- Slim `GameView` (`src/presentation/components/game-view.tsx`) to **one** shared shell (~180 LOC, ~18 props):
  - Renders `GameHeader`, `board-area` (with the switched board surface + `FeedbackBanner` + `CategoryCelebration`), and `GameActionBar` **once**.
  - Inside the board surface slot: switches between `ClassicBoardSurface` (`DragProvider` + pile row + `ScrollView` + `Foundation` + `Tableau` + `DragLayer`) and `Board3DView` (with `onUnavailable` fallback to classic).
  - Unifies `isDragging` state across Classic (`useDrag().isDragging`) and 3D (`onDraggingChange`).
- Update `tests/presentation/ui/board/game-view.test.tsx`: move overlay-specific assertions into `tests/presentation/ui/game/` (or test `GameOverlays` directly) while keeping pure board assertions in `game-view.test.tsx`.

## Files to Create / Modify

- **Create:** `src/presentation/game-feedback.ts`
- **Create:** `tests/presentation/game-feedback.test.ts`
- **Create:** `src/presentation/hooks/use-game-session.ts`
- **Create:** `src/presentation/hooks/use-game-interaction.ts`
- **Modify:** `src/presentation/hooks/use-game.ts`
- **Modify:** `src/presentation/screens/game-screen.tsx`
- **Modify:** `src/presentation/components/game-view.tsx`
- **Modify:** `tests/presentation/ui/board/game-view.test.tsx` (align overlay test location)
- **Modify:** `package.json` (add `tests/presentation/game-feedback.test.ts` to `test:fast` if not matched)

## Documentation Updates

- `docs/ui.md` §3 ("Component tree") & §4 ("View models and hooks"): Update the tree to show all modals/overlays mounted by `GameScreen` and list `game-feedback.ts`, `use-game-session.ts`, and `use-game-interaction.ts`. Keep within `docs/ui.md`'s 170-line budget in `tests/architecture/docs.test.ts`.

## Verification & Acceptance Criteria

- [ ] `src/presentation/hooks/use-game.ts` is under ~200 LOC; `GameViewProps` drops from 40 props to <= 20 props.
- [ ] `GameHeader`, `FeedbackBanner`, `CategoryCelebration`, and `GameActionBar` each appear **once** in `game-view.tsx`.
- [ ] Generated game loads do not invoke `JsonLevelRepository.list()`.
- [ ] `npm run test:presentation`, `npm run test:components`, `npm test`, `npm run test:coverage` (>= 80% presentation) pass.
- [ ] **Android Expo Go checks (both Classic and 3D boards):**
  - Tap-to-move, drag-and-drop, undo, restart confirm, new-level confirm, menu, rules, win overlay, and out-of-moves overlay all behave identically.
  - Dragging is blocked while any modal or overlay is open.
