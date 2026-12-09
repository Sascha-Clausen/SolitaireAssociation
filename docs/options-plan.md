# Phase 18 — Options screen and options repository (plan)

**Status:** Approved by Erik (2026-12-09); being implemented.

**Goal:** One central, persisted set of tuning options that the running app reads at the moment it needs a value, and a development-only **Options** screen, styled like the Custom settings screen and opened from a row under **Custom** on the start screen, where every option can be changed while the app runs.

## 1. What the code has today

Checked on `master` after Phase 17.

| Knob | Where | Today | How it reaches the code |
|---|---|---|---|
| Custom search time limit | `CUSTOM_TIME_LIMIT_MS` in `application/use-cases/create-custom-game.ts` | 5000 ms | module constant, read in `searchForLevel` and in `describeCustomGenerationError` (the "5 seconds" in the timeout message) |
| Quick play (Easy/Medium/Hard) time limit | **does not exist** | — | quick play stops after `CANDIDATE_LIMIT` levels or `SEEDS_PER_REQUEST` (50) seeds; it has no clock limit (see §2.1) |
| Seeds per quick play request | `SEEDS_PER_REQUEST` in `create-generated-game.ts` | 50 | module constant |
| Undo budget rule | `UNDO_MODE` in `infrastructure/services/composition-root.ts` | `'charge'` | composition root → `createGameSession({ undoMode })`, captured once per session |
| Undo depth | `MAX_UNDO_DEPTH` in `application/undo-history.ts` | 50 | module constant |
| Unsolved candidates rank first or last | `UNSOLVED_RANK` in `domain/generation/selection-config.ts` | `'last'` | default; already overridable per call through `SelectionSettings.unsolvedRank` |
| Candidate limit | `CANDIDATE_LIMIT`, same file | 10 | default; overridable through `SelectionSettings.candidates` |
| Solver branch limit | `BRANCH_LIMIT`, same file | 10 | default; overridable through `SelectionSettings.branches` |
| Drag start distance | `dragConfig.minDistance` in `presentation/drag/drag-config.ts` | 7 pt | module object, read in `draggable-card.tsx` |
| Drag snap-back time | `dragConfig.snapBackMs` | 180 ms | read in `drag-layer.tsx` worklet |
| Dragged card scale | `dragConfig.ghostScale` | 1.05 | read in `drag-layer.tsx` animated style |

The good news: the three selection knobs already flow through an injected `SelectionSettings` object, which the composition root simply never passes today. Only the time limit, `UNDO_MODE`, `MAX_UNDO_DEPTH` and `dragConfig` need plumbing.

### Other constants found, and whether to expose them

| Constant | Value | Recommendation |
|---|---|---|
| `SEEDS_PER_REQUEST` | 50 | Expose (Generation). It is the real cap on quick play today. |
| `MAX_UNDO_DEPTH` | 50 | Expose (Gameplay). Cheap, and useful when testing undo. |
| Feedback hint duration (`use-game.ts`) | 2500 ms | Expose (Gameplay) only if wanted; low value. Left out by default. |
| Category celebration (`use-game.ts`, `category-celebration.tsx`) | 1200 ms, 220/600/260 ms | Leave out: several coupled timings. |
| `ATTEMPTS_PER_SEED` | 5 | **Do not expose.** It changes which level a seed makes, so it would break "same seed, same level" (`GENERATOR_VERSION`). |
| `DIFFICULTY_CONFIG` (mixing, slack, columns…) | per difficulty | **Do not expose.** Same seed-identity reason, and the Custom screen already covers these knobs. |
| `WASTE_VISIBLE_CARDS`, `CARD_ASPECT_RATIO` | 3, 1.4 | Leave out: layout, not tuning. |

## 2. Decisions

### 2.1 Quick play time limit (decided 2026-12-09: add it, 3 s)

Before this phase there was none: quick play is capped by 10 candidates or 50 seeds, and measured requests take 235–400 ms in Node. Decision: **add** a quick play time limit, shared logic with Custom (stop when the limit passes, keep the best level found, fail only when none was made), default **3000 ms**, still also capped by `SEEDS_PER_REQUEST`. The solver gets the same `shouldStop` deadline Custom uses. With the default, today's behaviour does not change in practice.

### 2.2 Scope and visibility

- The Options screen is **development-only**, like Custom: the start-screen row shows only when `showCustom` (`__DEV__`) is true, and the `/options` route redirects to `/` in a release build.
- In a release build the app ignores any saved options and uses the defaults, so a value left over from testing can never ship to a player.

### 2.3 Persistence

- Options **persist across launches**, in their own versioned AsyncStorage entry `@solitaire-associations/options`, version 1, apart from the game save, progress and Custom settings (same pattern as `AsyncStorageCustomSettingsRepository`).
- Reading is **per field**: a missing, wrong-typed or out-of-range field falls back to its default, and the others are kept. A new option added later therefore needs no version bump; only a renamed or re-meant field does.
- Each change is saved right away (no Save button). Writes go through one queue so the last change wins.
- A **Reset to defaults** button at the bottom restores and saves every default.
- A failed read gives the defaults and is logged; a failed write keeps the in-memory value and is logged, like the other repositories.

### 2.4 How a change reaches running code

One in-memory **options store** owned by the composition root:

```ts
// src/application/options/app-options.ts
export type AppOptions = {
  readonly quickPlayTimeLimitMs: number;
  readonly customTimeLimitMs: number;
  readonly seedsPerRequest: number;
  readonly candidateLimit: number;
  readonly branchLimit: number;
  readonly unsolvedRank: UnsolvedRank;   // 'first' | 'last'
  readonly undoMode: UndoMode;           // 'charge' | 'refund'
  readonly undoDepth: number;
  readonly dragMinDistance: number;
  readonly dragSnapBackMs: number;
  readonly dragGhostScale: number;
};
export const DEFAULT_APP_OPTIONS: AppOptions;   // built from today's constants
export const APP_OPTION_RANGES;                 // min, max, step, or the choice list
export function readAppOptions(raw: unknown): AppOptions; // per-field fallback

// src/application/options/options-store.ts
export type OptionsStore = {
  get(): AppOptions;
  subscribe(listener: () => void): () => void;   // for useSyncExternalStore
  set(next: AppOptions): void;                     // notifies, then saves
  load(): Promise<void>;                           // reads the repository once at start
};
```

Rule: **read at the moment of use, never capture.** Each consumer reads `options.get()` when it starts a unit of work:

- **Generation:** the composition root builds `selection` (`candidates`, `branches`, `unsolvedRank`), `timeLimitMs` and `seedsPerRequest` from `options.get()` on every `createGeneratedGame` / `createCustomGame` call. The values are snapshotted at the start of a request, so changing an option mid-search has no effect on that search. `CUSTOM_TIME_LIMIT_MS` and `SEEDS_PER_REQUEST` stay as the defaults only.
- **Timeout message:** `CustomGenerationTimedOutError` carries the `timeLimitMs` it ran with, so the message says the right number of seconds instead of reading the constant.
- **Undo:** `createGameSession` takes `getUndoMode: () => UndoMode` and `getUndoDepth: () => number` instead of fixed values, and reads them in `canUndo` and `undo`. Switching charge/refund mid-game is safe because the counter is never restored from a snapshot (`game-rules.md` §10.6). A smaller depth trims the history on the next push. `useGame` subscribes to the store so the Undo button's enabled state updates when the mode changes (for example to refund while out of moves).
- **Drag:** `presentation/hooks/use-app-options.ts` wraps `useSyncExternalStore(store.subscribe, store.get)`. `draggable-card.tsx` and `drag-layer.tsx` read the drag values from it instead of `dragConfig`; worklets pick up new values on the next render. `drag-config.ts` is deleted (its values become the defaults). The `usePanGesture` reconfiguration on a changed `minDistance` must be checked against the installed react-native-gesture-handler docs at implementation time.
- **Start-up:** `ServicesProvider` calls `options.load()` once; until it resolves, `get()` returns the defaults. The first generation of a launch waits for the load (one awaited promise), so it never runs with stale defaults.
- **Tests and scripts:** `createAppServices({ options })` accepts an initial `Partial<AppOptions>` (replacing today's `undoMode` override). `measure:*` scripts and sweeps keep using the constants, unchanged.

Layering: the store and the options type live in `src/application/options/` (no UI or storage imports; drag values are plain numbers). The repository port is `application/ports/options-repository.ts`; the AsyncStorage adapter is `infrastructure/repositories/async-storage-options-repository.ts`. Domain is untouched: `selection-config.ts` keeps its constants as defaults.

## 3. The Options screen

- **Route** `src/app/options.tsx`, registered in `_layout.tsx`; thin wrapper around `presentation/screens/options-screen.tsx`, `useOptions` hook and `selectOptionsViewModel` selector, mirroring the Custom trio.
- **Entry:** a new `PickerRow` "Options" directly under "Custom" on the start screen (`testID="options-button"`), same `showCustom` gate.
- **Design:** identical to Custom: felt background, gold "Back", title + subtitle, rounded translucent rows with label, value text and − / + steppers, VoiceOver `adjustable` rows. The shared row is extracted from `custom-settings-screen.tsx` into `presentation/components/stepper-row.tsx` and used by both screens (Custom keeps its `custom-…` test IDs through a `testIDPrefix` prop).
- **Choice options** (undo mode, unsolved rank) use the same stepper row: − and + move through the two choices, and the value text shows the choice ("Charge" / "Refund", "First" / "Last").
- **Sections** with a small heading each, since there are 11 rows: Generation, Gameplay, Drag.
- **No Generate button.** In its place, a secondary **Reset to defaults** button with a confirm modal (reuses `ConfirmModal`).
- Steppers act immediately: each step updates the store (and therefore the running app) and saves.

### Rows, ranges and value text

| Section | Row | Default | Range | Step | Value text |
|---|---|---|---|---|---|
| Generation | Quick play time limit | 3.0 s | 0.5 – 15 s | 0.5 s | "3.0 s" |
| Generation | Custom time limit | 5 s | 1 – 30 s | 1 s | "5 s" |
| Generation | Seeds per request | 50 | 5 – 200 | 5 | "50 seeds" |
| Generation | Candidate levels | 10 | 1 – 30 | 1 | "10 levels" |
| Generation | Solver branches | 10 | 1 – 50 | 1 | "10 branches" |
| Generation | Unsolved levels rank | Last | First / Last | — | "Last" |
| Gameplay | Undo | Charge | Charge / Refund | — | "Charge (move stays spent)" |
| Gameplay | Undo depth | 50 | 1 – 200 | 1 (5 above 20) | "50 moves" |
| Drag | Drag starts after | 7 pt | 0 – 30 | 1 | "7 pt" |
| Drag | Snap-back time | 180 ms | 0 – 600 | 20 | "180 ms" |
| Drag | Dragged card scale | 1.05 | 1.00 – 1.30 | 0.01 | "105%" |

Ranges are a first proposal; Erik may want them wider for experiments.

## 4. Work packages (TDD through `/tdd-cycle`)

- **WP0 — Open the phase.** Add this plan as `docs/options-plan.md`, register it in `tests/architecture/docs.test.ts` (`LINE_BUDGETS`, `OPEN_PHASE_PLANS`). Update `docs/architecture.md` (locked decision: one options store, read at use), `docs/level-format.md` §10 (new options entry), `docs/game-rules.md` §10.6 (the undo rule comes from the options, not a constant), `docs/generation.md` §4 (time limits and knobs come from the options; the quick play time limit), `docs/ui.md` §2 (the `/options` route) and AGENTS.md (Persistence bullet, test-table row for `tests/presentation/ui/options/`).
- **WP1 — Options model and repository.** `app-options.ts` (defaults, ranges, `readAppOptions`, step function), `options-store.ts`, port, AsyncStorage adapter, storage key. Tests: per-field fallback, corrupt JSON, wrong version, out-of-range, write queue, subscribe/notify. Suites: `test:application`, `test:infrastructure`.
- **WP2 — Generation reads the options.** Quick play time limit (§2.1) with the solver deadline, `seedsPerRequest`, `timeLimitMs` on the use cases and on `CustomGenerationTimedOutError`, composition root builds `selection` per call, first request waits for `load()`. Suites: `test:application`, then `test:generation` (sweep unchanged at defaults).
- **WP3 — Undo and drag read the options.** `getUndoMode` / `getUndoDepth` in the session, `useAppOptions` hook, drag code reads it, `drag-config.ts` removed, `useGame` re-derives on option change. Suites: `test:application`, `test:presentation`.
- **WP4 — Options screen.** `stepper-row.tsx` extracted (Custom tests stay green), options selector, hook, screen, route, start-screen row, strings, reset with confirm. RNTL tests in `tests/presentation/ui/options/`. Suite: `test:components`.
- **Gate.** `npm test`, lint, typecheck, format check; iPhone device check in Expo Go (change each option and see it take effect without a restart; relaunch and see it kept; Reset restores defaults). Then a `docs/history.md` row and delete `docs/options-plan.md`, and set Status in AGENTS.md.

## 5. Risks

- **A stale option during a search.** Avoided by snapshotting at request start.
- **Worklets capturing old drag values.** The drag components re-render on change; checked by a component test and the device check.
- **Tuning values leaking into release.** Release ignores saved options (§2.2).
- **Ranges that make generation hang** (for example 50 branches × 30 candidates). The time limits bound every request, which is one more reason for §2.1.
