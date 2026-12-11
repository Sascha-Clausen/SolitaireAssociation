# Architecture and Decisions

**Last updated:** 2026-12-06

The locked decisions and the rules for changing the game. The layers, key model decisions, dormant parts, persistence and UI style are in [AGENTS.md](../AGENTS.md). Game behavior is in `docs/game-rules.md`, the level schema in `docs/level-format.md`, the generator in `docs/generation.md`, and completed phases in `docs/history.md`.

## 1. Goal

A playable, offline solitaire and word-association phone game, built with Expo and tested in Expo Go on a physical Android phone.

The engine is fully playable through automated tests before UI work. The UI is a thin layer: it renders state, collects taps and drags, and dispatches actions. It contains no game rules.

## 2. Constraints

Platform, stack and package rules are in [AGENTS.md](../AGENTS.md). In addition: no local emulator or simulator, no backend, TDD bottom-up.

## 3. Current state

- Quick play and dormant parts: see [AGENTS.md](../AGENTS.md) ("Status", "Architecture").
- Drag-and-drop is presentation-only and builds the same actions as taps.
- The save envelope: see [AGENTS.md](../AGENTS.md) ("Persistence").
- Automated checks: `npm test`, `npm run typecheck`, `npm run lint`, coverage thresholds, `npx expo-doctor` and `npx expo export --platform android`.

### Open items

- **VoiceOver on iOS does not announce move feedback:** the feedback banner and move counter use Android-only live regions.
- **Easy category mixing** averages above its target; see `docs/generation.md` §5.

## 4. Locked decisions

| Area | Decision |
|---|---|
| Level flow | Quick play only. The player picks a difficulty and the app generates the level. |
| Generated level | An ordinary `LevelDefinition` with ID `gen-<mode>-<seed>`. The rules do not change for it. |
| Recycle order | `drawPile = [...wastePile].reverse()`, all recycled cards face-down. The draw sequence repeats. |
| Stack selection | Any face-up tableau card starts a stack and carries every card above it. The whole stack must be face-up and single-category. |
| Single-card access | Category activation and word assignment only from a column top or the waste top. |
| Category cards | Uniform tableau rules; only foundation interactions differ. |
| Board width | Generated levels use 4, 5 or 6 columns. |
| Move costs | Valid actions 1; invalid actions 0; incorrect associations 1, or 0 with the `free` option (the reducer takes `MoveRules`); grant and restart 0. |
| Status precedence | `LEVEL_COMPLETED` > `OUT_OF_MOVES` > `PLAYING`. |
| Interaction | Tap-first, plus drag. Sound effects through `expo-audio`, presentation-only, with a player Sound switch (`docs/game-rules.md` §12.5). Hints, ads and music are deferred. |
| Undo | Card movements only, from an in-memory snapshot stack in `GameSession` (depth 50, never saved). The budget rule (`charge` or `refund`) and the depth come from the options; `docs/game-rules.md` §10.6. |
| Options | One in-memory options store, created by the composition root and loaded from its own storage entry. Code reads it when a unit of work starts (a generation request, an action, an undo, a render), never at import. Generation snapshots it per request. The constants stay as the defaults. A release build uses the defaults only. |

## 5. Architecture

Dependency direction, folder responsibilities, naming and key model decisions are in [AGENTS.md](../AGENTS.md) ("Architecture"). `GameState` holds `levelId`, `status`, `categories`, `cards`, the four locations, `completedCategoryIds`, `removedCardIds` and `movesRemaining`.

### 5.1 Drag stack notes

Drag uses `react-native-gesture-handler` 3 with `usePanGesture`, and Reanimated 4 with Worklets. These are the non-obvious parts:

- A drag starts after a short movement (no long-press) and lifts the waste top or a valid face-up stack. Drop targets are tableau columns and foundation slots; a drop builds the same `GameAction` as a tap.
- The hit point is the centre of the grabbed card, not the fingertip. Zones are measured at drag start and clipped to the visible part of each ScrollView, so a scrolled-away target cannot be hit.
- Every board ScrollView sets `scrollEnabled={false}` while a drag is active, which also keeps measured zone rects valid.
- `GestureDetector` needs a `GestureHandlerRootView` ancestor, so `TestSafeArea` provides one. Reanimated needs its Jest resolver and `setUpTests()`; Worklets needs its mock in `tests/support/setup.ts`, or Gesture Handler 3 throws on import.
- Shared values use `.get()` and `.set()` because the React Compiler is on.

The rules of the interaction are in `docs/game-rules.md` §5.6.

## 6. Live risks

| Risk | Mitigation |
|---|---|
| A generated level is unsolvable, too easy, or outside its bands | Built from its solution and replayed before use; 50-seed property test and 500-seed sweep (`docs/generation.md`). |
| Choosing among candidate levels makes a new game slow on the phone | Progress-only solver, yields between seeds, the Custom time limit, `npm run measure:selection`, and the knobs in `selection-config.ts` (`docs/generation.md` §4). |
| A generator or word-bank change breaks a game in progress | The save stores the full definition. |
| Expo Go SDK mismatch or Node 26 | Update Expo Go; run `npx expo-doctor`; use Node 22 LTS if Metro fails. |
| VoiceOver silence on iOS after a move | Known open item; do not claim accessibility done until fixed. |

## 7. Definition of Done

A feature is complete only when:

- Requirements are documented before implementation.
- Tests are written first and the affected layer suite passes during development.
- `npm test`, `npm run typecheck` and `npm run lint` pass at the end; `npx expo-doctor` is clean.
- Coverage stays above the per-layer thresholds.
- SOLID and the dependency direction are respected; domain and UI stay separated.
- Existing tests still pass.
- The feature is tested on the physical Android phone when applicable.
- The relevant documentation is updated.

A phase is complete only when its gate criteria are satisfied.

## 8. Start here

Follow "Project documents" in [AGENTS.md](../AGENTS.md). A phase's PR closes it: it deletes the plan and adds the row to `docs/history.md` (see "Plans and phases" in AGENTS.md).
