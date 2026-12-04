# Phase 10 — Level generation implementation plan

**Status:** Complete (WP0 to WP8). The iPhone check in Expo Go passed (reported by Erik, 2026-12-04). One follow-up is open (see "Follow-ups"). Comes after Phase 9 (drag-and-drop).

> **Phase 11 changes part of this plan** (`docs/fixed-layout-plan.md`): the tableau gets a fixed layout, with `i + 2` face-down cards under one face-up card in column `i`. Phase 11 replaces this plan's difficulty table, the 4 words per category, the face-down rule, the draw pile steering and the extra moves. Those sections are marked below and kept as the Phase 10 record. The current difficulty table is `docs/level-format.md` §11.2.

**Goal:** Replace the fixed level list with **quick play**. The player picks Easy, Medium or Hard and gets a new level, built on the device. Every level comes with a proof: a full list of moves that the real engine replays to `LEVEL_COMPLETED` within the level's move budget.

The game rules do not change. A generated level is an ordinary `LevelDefinition`: it passes `validateLevelDefinition`, is played by the same `GameSession`, and uses the same moves, costs, statuses and invariants.

No new dependency and no development build are needed. Everything runs in Expo Go.

## Decisions

| Topic | Decision |
|---|---|
| How players get levels | Quick play only. The home screen is a difficulty picker. Each "New level" generates a new level at the chosen difficulty. |
| Shipped levels 001–003 | Removed from the screens, kept in `src/infrastructure/data/levels/`. They are **dormant**: see "Dormant parts". |
| Where generation runs | On the device, at runtime, in a pure domain module `src/domain/generation/`. |
| Determinism | A small seeded random number generator in the domain. The same `(seed, difficulty, wordBank, generatorVersion)` always gives the same level. The domain never calls `Math.random`. |
| Seed | A random 32-bit integer from `Math.random`, drawn in the application layer through an injected `SeedSource`. Stored in the save, not shown to the player. |
| Proof of solvability | The generator builds each level from a winning sequence (reverse construction, below). The level is accepted only if replaying that sequence through `initializeGameState`, `validateGameAction` and `gameReducer` reaches `LEVEL_COMPLETED` with `movesUsed <= moves`. |
| Failed attempts | Each seed gets up to **5 construction attempts** (`ATTEMPTS_PER_SEED`), which continue the seed's random sequence, so a seed still always gives the same level. A seed fails only if all 5 attempts miss a band. Up to **50 seeds** per request, counting seeds passed over for reusing categories (see "Repeats"). If all 50 fail, the screen shows the existing "level could not be loaded" error. |
| Move budget | `moves = ceil(solutionLength × (1 + slack))`. |
| Solution quality | The generator adds no pointless moves. A test checks every solution stays within the difficulty's `maxExtraMoves` of the lower bound (see "Move budget"). No solver. |
| Difficulty | Three levels, player-chosen. Six knobs, all in one config object (`difficulty-config.ts`) so they can be tuned after playtesting. |
| Tricky words | Not used. Words stay unambiguous; meaning-based difficulty is out of scope. |
| Words | A bundled word bank (`src/infrastructure/data/word-bank.json`), about 30 categories × 8 words, loaded through a new `WordBankRepository` port. Claude drafts it; the user reviews it before it is merged. |
| Repeats | A new level avoids the categories of the previous level when one of the 50 seeds allows it: a seed whose level reuses one of them is passed over for the next. If none avoids them, the first level made is used. Levels are always generated without the generator's `avoid` option, so an ID rebuilds exactly the same level. "Previous" is read from the save. There is no separate history store. |
| Level ID and name | ID `gen-<difficulty>-<seed>` (e.g. `gen-hard-2847193`). Name is the difficulty: *Easy*, *Medium* or *Hard*, shown in the game header. |
| Save | One save slot. The envelope moves to **version 2** and holds the full `LevelDefinition`, the generation metadata (seed, difficulty, generator version) and the `GameState`. Version-1 saves are discarded quietly. |
| Progress | Completing a generated level writes no progress. There are no stats or win counters. |
| Routes | `index.tsx` is the difficulty picker. `game/[levelId].tsx` stays; for a `gen-` ID it restores the save if the IDs match and otherwise rebuilds the level from the seed and difficulty in the ID. |
| In-game actions | **Restart** replays the same level. **New level** (win overlay and game menu) generates a new level at the same difficulty and asks for confirmation if a game is in progress. **Get +5 moves** is unchanged. |

## Dormant parts

These stay in the code, stay wired, and keep their tests, but no screen uses them from Phase 10 on. They are kept for a future campaign.

- `LevelRepository`, `JsonLevelRepository`, the static level index `src/infrastructure/data/levels/index.ts`, and `level-001.json` to `level-003.json`.
- `ProgressRepository` and `AsyncStorageProgressRepository`. The progress storage key is left alone and never read.
- `LevelSelectScreen`, `useLevelSelect` and `loadLevelSelect`.
- All of these stay in the composition root and `ServicesProvider`. A future campaign only has to route a screen to them again.

The three shipped levels keep their scripted solution tests (`tests/integration/infrastructure/shipped-levels.test.ts`). They are an independent check on the engine: generator tests use the generator's own output, so they cannot catch a bug the generator and the engine share. The phase-7 and phase-9 component tests keep using level 1.

## Difficulty

> **Replaced by Phase 11.** Every difficulty now uses 5 words per category, 5/7/9 categories, the fixed tableau layout, an exact draw pile size and no extra moves. See `docs/fixed-layout-plan.md` and `docs/level-format.md` §11.2. The table below is the Phase 10 record.

Every difficulty uses 3 foundation slots and 4 words per category. Seven columns is the most the iPhone layout has been checked with.

| Knob | Easy | Medium | Hard |
|---|---|---|---|
| Categories | 3 | 4 | 5 |
| Tableau columns | 5 | 6 | 7 |
| Max face-down cards per column | 1 | 2 | 3 |
| Draw pile size | 4–6 | 7–9 | 10–12 |
| Recycles in the solution | 0 | 0–1 | ≥ 1 |
| Category mixing | ~30% | ~55% | ~80% |
| Slack over the solution length | +60% | +35% | +15% |

Definitions, so the generator and its tests measure the same thing:

- **Face-down per column:** the number of `faceUp: false` cards in one column of the initial tableau.
- **Recycles in the solution:** the number of `RECYCLE_WASTE` actions in the witness solution. This shapes the level; it does not prove that every solution needs a recycle.
- **Category mixing:** of all vertically adjacent pairs in the initial tableau (face-down cards included), the share whose two cards belong to different categories. A level is accepted when it is within ±15 percentage points of the target.
- **Slack:** see "Move budget".

Easy, Medium and Hard are roughly the size of levels 001, 002 and 003, with much tighter budgets than their 80, 100 and 120 moves.

## How generation works

`generateLevel(seed, difficulty, wordBank, options?): GenerationResult` is pure. On success it returns `{ ok: true, level: LevelDefinition, solution: readonly GameAction[] }`; on failure it returns `{ ok: false, reason }` (for tests and logging), and for `KNOBS_OUT_OF_BAND` also the `knobs` that missed their band. `options.avoid` is the `avoid` set below, used only by tests and tuning (the app never passes it); `options.config` replaces the difficulty's config, for tuning and tests. The seed is read as an unsigned 32-bit integer (`seed >>> 0`), and that value goes into the ID.

### 1. Pick the words

1. Start from every bank category. Remove the categories in the `avoid` set, if one was given. If fewer than the difficulty needs remain, ignore `avoid`.
2. Pick categories one at a time with the seeded random number generator, skipping any that are marked "never together" with one already picked. If this leaves too few categories, `avoid` is ignored and the picking runs again over the whole bank. If that also leaves too few, the seed fails with `NO_COMPATIBLE_CATEGORIES`.
3. Pick 4 words from each chosen category.
4. Build the cards using the ID conventions in `docs/level-format.md` §6: `category-<categoryId>` and `word-<categoryId>-<slug>`.

### 2. Reverse construction

Start from the solved end state: every category complete, every card removed, the foundation, tableau, draw pile and waste pile empty. Then apply **inverse steps** until every card is back on the board. Each inverse step undoes one forward action, so the forward solution is the list of those actions in reverse order.

| Inverse step | Undoes | Allowed when (so that the forward action is legal) |
|---|---|---|
| Un-complete + un-assign | The `ASSIGN_WORD` that completed a category | A foundation slot is free. The category card and 4 words go into the slot, and one word immediately leaves it (to a column top or the waste top). The two always happen together, so no intermediate state has 4 words in an incomplete slot. |
| Un-assign | `ASSIGN_WORD` | The slot holds 1–3 words. The word goes to the top of any column or to the waste top. |
| Un-activate | `ACTIVATE_CATEGORY` | The slot holds the category card and no words. The card goes to the top of any column or to the waste top. |
| Un-move stack | `MOVE_TABLEAU_STACK` | A face-up single-category run is taken from the top of column A and put on column B. After it leaves, A is empty or its new top is face-up and the same category (the forward destination rule). |
| Un-move waste | `MOVE_WASTE_TO_TABLEAU` | The top card of column A goes to the waste top. After it leaves, A is empty or its new top is face-up and the same category. |
| Un-draw | `DRAW_CARD` | The waste top goes face-down on top of the draw pile. |
| Un-recycle | `RECYCLE_WASTE` | The waste is empty and the draw pile is not. `wastePile = [...drawPile].reverse()`, all face-up; the draw pile becomes empty. |

The inverse steps are unchanged in Phase 11. The Phase 11 generator no longer uses un-move stack or un-move waste (see `docs/fixed-layout-plan.md`, "Extra moves").

Rules that apply to every step that puts a card on a column:

- **Face-down cards.** When a card lands on a column whose top is face-up and every card below that top is face-down, the generator may turn the old top face-down. Forward, removing the card then exposes it and flips it, at no cost (`docs/game-rules.md` §5.5). Otherwise the old top stays face-up. This keeps invariant 11 (face-down below face-up) and keeps each column under the difficulty's face-down limit.
- **Slots.** At most 3 slots are occupied at any time. The slot index used in the inverse step becomes the forward action's `slotIndex`.
- **Completion order.** Un-complete always undoes the most recently completed category, so the solved end state fixes the forward completion order (the order of the picked categories).

How the generator steers (`src/domain/generation/generate-level.ts`):

> **Phase 11:** the draw pile has an exact size, each column has a fixed capacity, every card that lands on a non-empty column turns the old top face-down, and there are no extra moves. See `docs/fixed-layout-plan.md`, "How generation changes". The list below is the Phase 10 record; recycles and mixing still work this way.

- **Draw pile size.** It picks the size from the band first. Each card leaving the foundation goes to the waste with probability `wasteLeft / placementsLeft`, so exactly that many cards reach the waste, and every one ends in the draw pile.
- **Recycles.** It picks the number of recycles from the band (Hard: 1 or 2), and splits the waste placements into that many plus one non-empty groups. Between two groups it un-draws the whole waste and un-recycles. So every pass of the draw pile holds a card the solution uses.
- **Columns.** Empty columns are filled before the tableau runs out of cards, so every column of a generated level starts with at least one card.
- **Mixing.** Each card for the tableau lands on a top of the same or another category, whichever brings the mixing closer to its target. The card and the column are chosen together, among the cards that can leave the foundation now.
- **Extra moves.** An un-move has a purpose in the forward solution: un-move stack only onto a column whose top it turns face-down (the forward move reveals that card), and un-move waste only right after a card went to the waste (the forward move uncovers the waste card the next action uses). Neither empties a column, and each must keep the mixing at least as close to its target. They stop at `maxExtraMoves`.
- **Steering chances.** How often a step is an extra move, a draw, or turns an old top face-down are in the config's `steering` field. They are tuning values, not measured knobs.

The construction ends when every card is in the tableau or the draw pile, the waste is empty and the foundation is empty. The waste is emptied with un-draws. The difficulty knobs steer the random choices: how often cards go to the waste rather than a column, how often an old top is turned face-down, which column a card lands on (same or different category), and when to un-recycle.

### 3. Set the budget and check the knobs

1. `solutionLength` = the number of forward actions. `moves = ceil(solutionLength × (1 + slack))`.
2. Measure the knobs on the result. A level outside any band in the difficulty table is rejected.
3. Check the solution quality (below).

### 4. Accept or retry

1. `validateLevelDefinition(level)` must pass.
2. `replaySolution(level, solution)` runs the solution from `initializeGameState(level)`. Every action must validate, and the final status must be `LEVEL_COMPLETED` with `movesUsed <= level.moves`.
3. If a band check fails, `generateLevel` makes another construction attempt from the same random sequence, up to `ATTEMPTS_PER_SEED` (5). Steps 1 and 2 pass by construction; they guard against a generator bug.
4. If the seed fails, the application use case tries the next seed, up to 50.

## Move budget

The lower bound on any solution is:

```text
lowerBound = categories × 5      (1 activation + 4 assignments each)
           + draws in the solution
           + recycles in the solution
```

From Phase 11 each category has 5 words, so the first term is `categories × 6`, and `maxExtraMoves` is 0: the witness solution equals the lower bound (`docs/fixed-layout-plan.md`).

Every forward action beyond that is a tableau move or a waste-to-tableau move. The generator never adds a step that has no purpose. Each difficulty has a `maxExtraMoves` (starting values: Easy 2, Medium 3, Hard 4, tuned with the rest of the config). Every level must have `solutionLength - lowerBound <= maxExtraMoves`. This keeps the witness close to the shortest solution, so Hard's slack stays tight in practice.

For category counts other than 4 words, the general form of the first term is `Σ (1 + requiredCount)`. `replaySolution` rejects a solution that contains `GRANT_MOVES`, so the engine's own move check keeps `movesUsed <= moves`.

## Word bank

`src/infrastructure/data/word-bank.json`, schema in `docs/level-format.md` §12:

- About 30 categories, at least 6 words each (aim for 8).
- Word text is unique across the whole bank, ignoring case, so any mix of categories is unambiguous.
- `neverTogether` lists pairs of categories that overlap in meaning (e.g. Fruits / Colors, Birds / Animals). The generator never puts a pair in the same level.
- A domain validator checks all of this. The infrastructure test validates the shipped bank. An invalid bank is a test failure.

## Application and persistence

### Use cases and session

- `SeedSource` (application type): `() => number`. The composition root passes a `Math.random`-based source; tests pass a fixed sequence.
- `WordBankRepository` (port): `load(): Promise<WordBank>`. Implemented by `JsonWordBankRepository` with a static JSON import, validated on load.
- `createGeneratedGame(difficulty)` use case (`src/application/use-cases/create-generated-game.ts`):
  1. Read the save to get the previous level's categories. Any saved game counts, whatever its status. A failed read means none.
  2. Up to 50 times (`SEEDS_PER_REQUEST`): draw a seed and call `generateLevel` without `avoid`; it validates and replays the level before it returns it. Take the first level that uses none of the previous categories. If none of the 50 seeds avoids them, take the first level made.
  3. On success, save a fresh game (version 2) and return `{ levelId, failures }`. A failed read or write is listed in `failures` and logged; it does not stop the new game. If no seed made a level, throw `LevelGenerationFailedError` (the difficulty and the last seed's reason) and leave the save as it was. A word bank that cannot be loaded fails the request.
- `GameSession.load(levelId)`:
  - `gen-` IDs: restore the save if its level ID matches. The game repository returns only saves whose state validates against the saved definition. Otherwise rebuild from the seed and difficulty in the ID (one seed, no retries, the same checks) and start it fresh; loading saves nothing. If the seed fails, throw `LevelGenerationFailedError`; if the ID is not a well-formed `gen-<difficulty>-<seed>`, throw `LevelNotFoundError`. The screen shows "level could not be loaded" for both.
  - `createGeneratedGame` makes every level the same way, without `avoid`, so with the same word bank and generator version a rebuild gives exactly the level first made with that ID.
  - Other IDs: the dormant `LevelRepository` path, unchanged.
- `applyGameAction` writes progress on completion only for non-generated levels.
- Restart uses the loaded definition, as it does now.

### Save envelope version 2

```ts
type GameSaveV2 = {
  level: LevelDefinition;            // the full definition, generated or shipped
  generation: {
    seed: number;
    difficulty: 'easy' | 'medium' | 'hard';
    generatorVersion: number;
  } | null;                          // null for a dormant shipped level
  state: GameState;
};
```

- `GAME_SAVE_VERSION` becomes 2. `decodeSaveEnvelope` already returns `null` on a version mismatch, so a version-1 save falls back to "no save" and the player sees the picker.
- The saved `level` is validated with `validateLevelDefinition`, and `state` with `validateGameState(state, level)`. Either failing means "no save".
- `generation` must be `null` or have a `seed` that is an unsigned 32-bit integer, a known `difficulty` and a positive integer `generatorVersion`. Anything else, including a missing field, means "no save". An older generator version is accepted.
- `generation` must agree with the level ID: a `gen-` level needs metadata whose `generatedLevelId(difficulty, seed)` equals the ID, and any other level needs `null`. A mismatch means "no save". `generatedLevelId` and `isGeneratedLevelId` live in `src/domain/generation/generated-level-id.ts`; the generator and the load path use them.
- `AsyncStorageGameRepository.load` does these checks and returns `GameSaveV2 | null`, so the application only sees validated saves. A version-2 save that fails them is logged through the composition root's logger ("Discarded an invalid saved game.", with the issues); a missing, unreadable or version-1 save is not.
- A shipped level still checks the saved state against the definition from `LevelRepository`, so a save made before the level file changed starts fresh.
- Because the definition is stored, a game in progress still works after an update changes the generator or the word bank.
- `GameRepository.save` takes the whole `GameSaveV2` instead of a bare `GameState`.

## Screens and routes

- **Difficulty picker** (`DifficultyPickerScreen`, routed from `src/app/index.tsx`):
  - **Continue (Easy/Medium/Hard)** when a game is in progress (a valid save whose status is `PLAYING` or `OUT_OF_MOVES`).
  - **Easy**, **Medium**, **Hard** buttons. If a game is in progress, a confirmation asks before replacing it.
  - **How to play**, as on the current level select.
  - While a level is being generated, the buttons are disabled and show a busy state.
- **Game screen:** the header shows the difficulty name. The win overlay's "Next level" becomes **New level**. The game menu gains **New level**. Both ask for confirmation if the game is in progress, then generate and `router.replace` to the new ID.
- Strings live in `src/presentation/strings.ts`. Components receive view models and callbacks; the use case decides.

Details settled in WP7:

- **In progress** means a saved *generated* game whose status is `PLAYING` or `OUT_OF_MOVES`. A save of a dormant shipped level offers no Continue and no confirmation.
- The picker reads the save when it appears and again when it regains focus. The difficulty buttons stay disabled until the save has been read.
- A failed generation on the picker shows "The level could not be loaded" with the error message and **Try again**, which retries the same difficulty without asking again.
- The game screen offers **New level** only for a generated level. A dormant shipped level keeps **Next level**.
- From the win overlay, the busy state and the error are shown in the overlay itself; **New level** is also the retry.
- From the menu, the confirmation dialog stays open while generating, and shows the error with **Try again**. This avoids stacking a second dialog.
- While a new level is being generated, the old game accepts no action and saves nothing, so it cannot overwrite the new save.
- The overlay button "Level select" is now **Home**, and the menu's "Back to levels" is **Back to home**.
- How to play gains a "New levels" section.
- VoiceOver hears the busy state and generation failures through announcements; live regions are Android-only.

## Work packages

Docs first, then tests, then code (AGENTS.md workflow). Each package is built with `/tdd` cycles and ends green on its suite.

### WP0: Docs

- [x] This plan.
- [x] `docs/level-format.md`: scope the "no randomness" rule to shipped levels; add generated levels (§11) and the word-bank schema (§12); mark the lineup dormant.
- [x] `docs/game-rules.md`: replace "shipped levels" wording with wording that covers generated levels.
- [x] `docs/implementation-plan.md`: Phase 10 entry; locked decisions; dormant parts.
- [x] `AGENTS.md`: status, routes, persistence, testing rules, test-suite table.
- [x] `README.md`: "How to play" and the architecture summary (WP7, when the UI changes).

### WP1: Seeded random number generator (TDD)

- `src/domain/generation/random.ts`: a small seeded generator (for example mulberry32) with `nextInt(min, max)`, `pick`, `shuffle` and `chance(p)`. Pure: it returns the next generator state rather than mutating hidden state, or is created per call from the seed.
- API: `createRandom(seed: number): Random` (mulberry32), created per call from the seed. A `Random` keeps its own position in the sequence; there is no module-level state. `nextInt(min, max)` takes integers and includes both ends. `pick(items)` returns one element and throws on an empty list. `shuffle(items)` returns a new array and leaves the input unchanged. `chance(p)` is true with probability `p`: never for 0, always for 1.
- Tests in `tests/unit/domain/generation/`: same seed gives the same sequence; different seeds differ; `nextInt` stays in range (fast-check); `shuffle` is a permutation (fast-check).

### WP2: Word bank (TDD), then draft and review

- `src/domain/generation/word-bank.ts`: the `WordBank` type and `validateWordBank`, returning structured issues like the level validator.
- Tests: fewer than 6 words; duplicate word text across categories, ignoring case; duplicate category IDs or names; `neverTogether` naming a missing category; an empty bank.
- `WordBankRepository` port, `JsonWordBankRepository`, and an in-memory fake in `tests/fakes/`.
- Draft `src/infrastructure/data/word-bank.json` (about 30 × 8) and `tests/integration/infrastructure/word-bank.test.ts`.
- **Stop here for the user to review the word bank before WP3.** (The user asked not to stop, so the draft was committed first. The user approved the word bank on 2026-12-04.)

### WP3: Generator (TDD)

- `src/domain/generation/difficulty-config.ts`: the knob table, `slack` and `maxExtraMoves` per difficulty, and `GENERATOR_VERSION`.
- `src/domain/generation/select-words.ts`: category and word selection with `avoid` and `neverTogether`. Card IDs use `wordSlug` from `word-bank.ts`, the same slug helper as the word bank validator.
- `src/domain/generation/reverse-construction.ts`: the inverse steps, one TDD cycle per step, each tested against its forward counterpart (apply the inverse, then the forward action through `validateGameAction` and `gameReducer`, and get the original state back).
- `src/domain/generation/generate-level.ts`: assembly, budget, knob measurement.
- `src/domain/generation/replay-solution.ts`: the replay check.
- Unit tests in `tests/unit/domain/generation/`, including a fast property test over 50 seeds per difficulty: the level validates, the replay passes, the knobs are within their bands, and the solution is within `maxExtraMoves` of the lower bound.

### WP4: Generation sweep

- `tests/integration/generation/generation-sweep.test.ts`: **500 seeds per difficulty**. For each, generation with up to 50 attempts succeeds, the level validates, the replay passes, the knobs are within their bands, and each level takes **under about 100 ms** to generate in Node.
- Add `npm run test:generation` (`tests/integration/generation/`). It is also part of `npm test`.
- Seed derivation for the sweep only: base seeds are `1..500` per difficulty. For base seed `s`, try seeds `s, s+1, … s+49` (each `>>> 0`) in order and take the first that `generateLevel` accepts. These are the "up to 50" seeds of this section (each seed still makes its own `ATTEMPTS_PER_SEED` construction attempts). A base seed with no accepted seed in 50 fails the sweep. The application layer's retry (WP5) draws its seeds from `SeedSource` instead.
- Per level, the sweep checks: `validateLevelDefinition`, `replaySolution` reaches `LEVEL_COMPLETED` within `moves`, and `findOutOfBand(measureLevel(...))` is empty (its `extraMoves` knob covers `solutionLength - lowerBound <= maxExtraMoves`). Generation time is measured with `performance.now()` around the accepted `generateLevel` call only, after a JIT warm-up of 20 seeds, and must be under 100 ms.

### WP5: Application (TDD)

- `SeedSource`, `createGeneratedGame`, `LevelGenerationFailedError`, and the `GameSession.load` branch for `gen-` IDs.
- `applyGameAction`: no progress write for generated levels.
- Tests in `tests/unit/application/` with the in-memory fakes and a fixed seed sequence: success on the first seed; retry after a failing seed; failure after 50; a seed passed over for reusing the saved level's categories; the first level made kept when no seed avoids them; restore when IDs match; rebuild from the ID when they do not; a failed rebuild; restart replays the same level; no progress write.
- `parseGeneratedLevelId` (`src/domain/generation/generated-level-id.ts`) reads the difficulty and seed back from an ID for the rebuild. It accepts only the exact form `generatedLevelId` writes: a known difficulty and an unsigned 32-bit seed in decimal without leading zeros.
- `GameSessionDependencies` gains `wordBank`. The two WP6 tests that expected "not found" for an unsaved `gen-` ID were removed before the cycle that replaced that behavior, because the gate cannot change a baseline test.

### WP6: Persistence (TDD)

- `GAME_SAVE_VERSION = 2`, `GameSaveV2`, `GameRepository.save(save)`, and `AsyncStorageGameRepository`.
- Tests in `tests/integration/infrastructure/`: round trip; a version-1 save reads as no save; a saved definition that fails validation reads as no save; the dormant progress key is untouched.
- Composition root: add `wordBank` and `seedSource`; keep `levels` and `progress`.
- Built test-first without the `/tdd` gate for the contract change: `scripts/tdd-gate.mjs` rejects a red phase that breaks a baseline test and a green phase that edits tests, so a cycle cannot change an existing port signature (`GameRepository.save(state)` to `save(save)`). The follow-up behaviors (ID helper, metadata/ID check, discard warning) went through the gate.
- `SeedSource` (`src/application/ports/seed-source.ts`) arrived here rather than in WP5, because the composition root wires it. Application use cases now take `ActiveGame` (level and generation) and save the whole `GameSaveV2`.

### WP7: UI (TDD)

- `DifficultyPickerScreen`, `useDifficultyPicker`, and its selector. Route `src/app/index.tsx` to it.
- Game screen: **New level** on the win overlay and in the menu, with confirmation; header name.
- The UI has no logger access, so the composition root gives it a `createGeneratedGame` that already has the logger (and the repositories and seed source) bound.
- Strings and the How-to-play text.
- Component tests in `tests/components/phase-10/`: Continue shown only with a game in progress; each difficulty starts a game; confirmation before replacing a game in progress; busy state while generating; the generation error state; New level from the win overlay and the menu; restart keeps the same level; a version-1 save lands on the picker.
- Selector unit tests in `tests/unit/presentation/`.
- Update `README.md`.

### WP8: QA gate

- [x] Run the automated gate (see "Verification"). Passed at `f694b6d`.
- [x] Update the Phase 10 status in `docs/implementation-plan.md` (header status and §3 "Current repository state").
- [x] Record the device check below in the Phase 10 section of `docs/implementation-plan.md`. Passed (reported by Erik, 2026-12-04).

## Verification

- **During development:** the narrowest suite. `npm run test:domain` for the generator, `npm run test:generation` for the sweep, `npm run test:application`, `npm run test:infrastructure`, `npm run test:presentation`. After changing `tests/fakes/` or `tests/fixtures/`: `npm run test:fast`.
- **At the end, once:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:coverage` (domain ≥ 95, application ≥ 90, infrastructure ≥ 85, presentation ≥ 80), `npx expo-doctor`, `npx expo export --platform ios`.
- **iPhone in Expo Go:**
  - play one level to completion at each difficulty;
  - generation feels instant (no visible wait on Easy; under half a second on Hard);
  - New level from the win overlay and the menu, with and without a game in progress;
  - Continue after killing and relaunching the app;
  - an existing version-1 save from the MVP lands on the picker without a crash;
  - 7-column Hard boards fit;
  - VoiceOver labels on the picker;
  - VoiceOver announces "Dealing a new level…" and a generation failure, on the picker and on the game screen.

### Follow-ups

- **Open.** Known issue from before WP7, not fixed (out of scope): the feedback banner and the move counter in the game header rely only on live regions, which are Android-only, so VoiceOver on iOS does not hear move feedback. The device check did not record a result for it.

## Risks

| Risk | Mitigation |
|---|---|
| Reverse construction gets stuck or produces levels outside the knob bands | Bands are tunable in one config. The sweep test catches exhausted retries before release. |
| The witness is much longer than the shortest solution, so Hard is easy | `maxExtraMoves` against the lower bound, checked in every test. |
| Generation is slow on the device (Hermes) | Under 100 ms in Node in the sweep; a busy state on the picker; device check. |
| A generator update changes what a seed produces | The save stores the full definition. Only a route rebuild (no matching save) uses the new generator, and it is validated and replayed like any new level. |
| An ambiguous word slips into the bank | Bank-wide uniqueness, `neverTogether`, and the user's review in WP2. |
| Dormant code rots | It stays wired, tested and covered by the thresholds. |

## Out of scope

Meaning-based difficulty (tricky words), a solver, showing or sharing seeds, daily challenges, statistics and win counters, a campaign mode, and a level editor.
