# Architecture

The goal, the constraints, the current state, the risks and the Definition of Done. The layers, the UI style rules and the workflow are in [AGENTS.md](../AGENTS.md). Decisions and their reasons are in `docs/adr/` (index in `docs/adr/README.md`). Game behavior is in `docs/game-rules.md`, the level schema in `docs/level-format.md`, the generator in `docs/generation.md`, and the UI map in `docs/ui.md`.

## 1. Goal

A playable, offline solitaire and word-association phone game, built with Expo and tested in Expo Go on a physical Android phone.

The engine is fully playable through automated tests before UI work. The UI is a thin layer: it renders state, collects taps and drags, and dispatches actions. It contains no game rules.

## 2. Constraints

Platform, stack and package rules are in [AGENTS.md](../AGENTS.md) and ADR-0013. In addition: no local emulator or simulator, no backend, and test-first, bottom-up. Hints, ads and music are deferred: each needs a SOL ticket with its plan before any work.

## 3. Current state

- Quick play is the shipped flow. The dormant parts are listed in [AGENTS.md](../AGENTS.md) ("Status") and ADR-0003.
- Drag-and-drop is presentation-only and builds the same actions as taps (ADR-0010).
- The save envelopes are described in `docs/level-format.md` §10.
- Automated checks: `npm test`, `npm run typecheck`, `npm run lint`, coverage thresholds, `npx expo-doctor` and `npx expo export --platform all`.
- Each pull request and master commit gets an Android preview in Expo Go, published as an EAS Update, and iOS previews publish on demand; the workflows are in [AGENTS.md](../AGENTS.md) ("Expo, native code, and EAS") and ADR-0020.

### Known limitations

- **Player options screen for release builds.** The player settings, **Sound**, **Board** and **Drag help**, are saved in their own entry and kept in release builds, but their screen is the development-only Options screen (`docs/game-rules.md` §12.4). No player options screen exists yet; a store build needs one.
- **VoiceOver on iOS does not announce move counter changes.** Feedback hints and category celebrations announce through `useAnnouncement`; the move counter does not. Do not claim accessibility is complete until this is fixed.
- **Easy category mixing** averages above its target, inside the band; see `docs/generation.md` §5.1.

Each limitation is tracked as a ticket in Jira project SOL. This section records only the current behavior.

## 4. Architecture

The layers, their dependency direction and the key model decisions are in [AGENTS.md](../AGENTS.md) ("Architecture") and ADR-0002. `GameState` holds `levelId`, `status`, `categories`, `cards`, the four locations, `completedCategoryIds`, `removedCardIds` and `movesRemaining`.

### 4.1 Drag stack notes

Drag uses `react-native-gesture-handler` 3 with `usePanGesture`, and Reanimated 4 with Worklets. These are the non-obvious parts:

- A drag starts after a short movement (no long-press) and lifts the waste top or a valid face-up stack. Drop targets are tableau columns and foundation slots; a drop builds the same `GameAction` as a tap.
- The hit point is the centre of the grabbed card, not the fingertip. Zones are measured at drag start and clipped to the visible part of each ScrollView, so a scrolled-away target cannot be hit.
- Every board ScrollView sets `scrollEnabled={false}` while a drag is active, which also keeps measured zone rects valid.
- `GestureDetector` needs a `GestureHandlerRootView` ancestor, so `TestSafeArea` provides one. Reanimated needs its Jest resolver and `setUpTests()`; Worklets needs its mock in `tests/support/setup.ts`, or Gesture Handler 3 throws on import.
- Shared values use `.get()` and `.set()` because the React Compiler is on.

The rules of the interaction are in `docs/game-rules.md` §5.6.

## 5. Live risks

| Risk | Mitigation |
|---|---|
| A generated level is unsolvable, too easy, or outside its bands | Built from its solution and replayed before use; 50-seed property test and 500-seed sweep (`docs/generation.md`, ADR-0004). |
| Choosing among candidate levels makes a new game slow on the phone | Progress-only solver, yields between seeds, the Custom time limit, `npm run measure:selection`, and the knobs in `selection-config.ts` (`docs/generation.md` §4, ADR-0006). |
| A generator or word-bank change breaks a game in progress | The save stores the full definition (ADR-0005). |
| Expo Go SDK mismatch or Node 26 | Update Expo Go; run `npx expo-doctor`; use Node 22 LTS if Metro fails. |
| VoiceOver silence on iOS after a move | Known limitation in section 3. |
| The 3D board fits every column into the view without scrolling, so tall Hard columns shrink card text | The Board setting falls back to the classic board. |
| A pull request preview does not open in Expo Go | The `sdkVersion` runtime policy, Expo Go signed in to `r4v3r-apps`, and the `EXPO_TOKEN` secret set (ADR-0020). |

## 6. Definition of Done

A feature is complete only when:

- Its behavior is stated in the rule docs before implementation, and a decision worth keeping has an ADR.
- Tests are written first and the affected layer suite passes during development.
- `npm test`, `npm run typecheck` and `npm run lint` pass at the end; `npx expo-doctor` is clean.
- Coverage stays above the per-layer thresholds.
- SOLID and the dependency direction are respected; domain and UI stay separated.
- Existing tests still pass.
- The feature is tested on the physical Android phone through the pull request's preview when applicable, and the PR body lists the checks.
- The relevant documentation is updated.

A change is complete when its Android checks pass and the user has merged its PR.
