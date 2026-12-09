# Level Generation

**Status:** Current implementation reference
**Last updated:** 2026-12-07

How the app builds a level on the device. The schema of the result is in `docs/level-format.md` §11; this document covers the algorithm, the difficulty knobs and the acceptance checks.

Generated levels are the only levels the player sees. The three shipped levels, level select and progress are dormant: kept, wired and tested, but not shown.

---

## 1. Determinism and identity

- `generateLevel(seed, mode, wordBank, options?)` is pure. `mode` is a difficulty or `custom`; `custom` needs `options.config`, from `customConfig` (section 2.1). It returns `{ ok: true, level, solution }` or `{ ok: false, reason }` (plus the knobs that missed their band for `KNOBS_OUT_OF_BAND`).
- The seed is an unsigned 32-bit integer. The application layer draws it from `Math.random` through the injected `SeedSource`; the domain never calls `Math.random`.
- The same `(seed, mode, word bank, GENERATOR_VERSION)`, plus the config for `custom`, always produces the same level and solution. `GENERATOR_VERSION` is 5. The optional `avoid` set is an input too: the app passes the previous level's categories.
- The ID is `gen-<mode>-<seed>`. With an unchanged generator and word bank and no `avoid`, a difficulty's ID alone rebuilds the level; with `avoid` it may not, and a custom ID never does: its settings are not in it (`docs/level-format.md` §11.4).
- A generated level exists only in memory and in the save envelope. It is never written to `src/infrastructure/data/levels/`.

## 2. Config

`DIFFICULTY_CONFIG` in `src/domain/generation/difficulty-config.ts` is the single source of the knobs. The table in `docs/level-format.md` §11.2 must match it; a config test compares the two.

- `tableauLayout(config)` returns the face-down count of each column: `firstColumnFaceDown` for the first, then one more per column to the right. Every preset uses 2, so its columns hold `[2, 3, …, columns + 1]`.
- `tableauSize(config)` returns the tableau card count: face-down cards plus one face-up card per column.
- `wordsPerCategory` is a band, 3 to 9. Each picked category draws its own count from it.
- `drawPile` is a band, `{ min: 50 }` with no ceiling. The level's draw pile is its card count minus `tableauSize(config)`, so the card target is `tableauSize(config) + drawPile.min`: Easy 68, Medium 75, Hard 83.
- There is no `categories` knob: the count follows from the card target and the drawn word counts.
- `maxExtraMoves` is 0 for every difficulty: the witness solution equals the lower bound.
- `minSolutionLength` is a filter, not steering: a construction whose witness solution is shorter is rejected like any other missed band (the `solutionLength` knob). It is 0 for every preset, so the presets never reject on it.
- `steering.draw` is the only steering value. It is a tuning knob, not measured on the result.

Changing a knob means changing the table and the tests in the same commit.

### 2.1 Custom settings

`customConfig(settings)` in `src/domain/generation/custom-settings.ts` turns a `CustomSettings` value into a `DifficultyConfig` named `Custom`. The settings are whole numbers: percentages are stored as percent (55 is 55%), and `customConfig` divides them by 100. `isValidCustomSettings` accepts only whole values inside their range and on their step.

| Setting | Config field | Range | Step | Starting value |
|---|---|---|---|---|
| `foundationSlots` | `foundationSlots` | 1 to 6 | 1 | 3 |
| `columns` | `columns` | 3 to 8 | 1 | 5 |
| `firstColumnFaceDown` | `firstColumnFaceDown` | 0 to 6 | 1 | 2 |
| `drawPileMin` | `drawPile.min` | 0 to 120 | 5 | 50 |
| `recycles` | `recycles`, exact: `{ min: n, max: n }` | 0 to 4 | 1 | 1 |
| `mixing` | `mixing` (%) | 0 to 100 | 5 | 55 |
| `mixingTolerance` | `mixingTolerance` (points) | 0 to 50 | 5 | 15 |
| `minSolutionLength` | `minSolutionLength` | 0 to 400 | 10 | 0 |
| `slack` | `slack` (%) | 0 to 200 | 5 | 35 |
| `drawChance` | `steering.draw` (%) | 0 to 100 | 5 | 40 |

Words per category stay 3 to 9 and `maxExtraMoves` stays 0. A combination that makes no level within the time limit fails with a timeout (section 4); `isValidCustomSettings` does not reject it up front.

## 3. Algorithm

### 3.1 Pick the words

1. Shuffle the bank's categories with the seeded generator. Start from that order minus the `avoid` set.
2. Take categories one at a time, skipping any marked `neverTogether` with one already taken. For each, draw a count from the `wordsPerCategory` band and cap it at the category's word count; that is its `requiredCount`. Stop once the cards (`Σ (1 + requiredCount)`) reach the card target.
3. If the order runs out first, drop `avoid` and take again over the whole order; then fail with `NO_COMPATIBLE_CATEGORIES`.
4. Pick `requiredCount` words from each taken category.
5. Build cards with the ID conventions in `docs/level-format.md` §6.

### 3.2 Reverse construction

Start from the solved end state — every category complete, every card removed, all piles empty — and apply inverse steps until every card is back on the board. The forward solution is those steps in reverse order.

| Inverse step | Undoes | Allowed when |
|---|---|---|
| Un-complete + un-assign | The `ASSIGN_WORD` that completed a category | A slot is free. The category card and its words go into the slot, and one word leaves it immediately, so no intermediate state is over-full. |
| Un-assign | `ASSIGN_WORD` | The slot holds fewer words than `requiredCount`. |
| Un-activate | `ACTIVATE_CATEGORY` | The slot holds the category card and no words. |
| Un-move stack | `MOVE_TABLEAU_STACK` | A face-up single-category run moves from one column top to another. A category card may only be its top card. The source must stay empty or keep a face-up same-category word on top. |
| Un-move waste | `MOVE_WASTE_TO_TABLEAU` | A column top moves to the waste top, under the same source condition. |
| Un-draw | `DRAW_CARD` | The waste top goes face-down onto the draw pile. |
| Un-recycle | `RECYCLE_WASTE` | The waste is empty and the draw pile is not; `wastePile = [...drawPile].reverse()`, face-up. |

Phase 11 rules for every placement on a column:

- **Capacity.** Column `i` takes `tableauLayout[i] + 1` cards in total. A card may only land on a column that still has room, and because tableau placements equal the total capacity, every column ends full.
- **Burying.** A card landing on a non-empty column turns the old top face-down. The first card on an empty column stays face-up. So each column ends with exactly one face-up card, on top.
- **Empty columns.** Empty columns are filled before tableau placements run out, so no column starts empty.
- **Mixing.** Each card lands on a column whose top is the same or another category, whichever brings the measured mixing closer to its target, among columns with room. It falls back to an empty column, then to any column with room.
- **Recycles.** Waste placements are split into `recycles + 1` non-empty groups. Between groups the whole waste is un-drawn and un-recycled, so every pass of the draw pile holds a card the solution uses.
- **Extra moves.** Every placement buries the old top, so no column ever has two face-up cards and the un-move steps cannot apply. The witness solution is exactly the lower bound.

The inverse steps `UNMOVE_STACK` and `UNMOVE_WASTE` stay in `reverse-construction.ts` with their tests; a later phase may use them again.

The forward solution flips each face-down card when the card above it leaves, at no cost (`docs/game-rules.md` §5.5). Players may use tableau moves the witness does not need.

### 3.3 Budget and knob checks

1. `moves = ceil(solutionLength × (1 + slack))`.
2. `measureLevel` reports columns, `faceDownPerColumn`, `faceUpPerColumn`, draw pile size, recycles, mixing and extra moves.
3. `findOutOfBand` rejects a level that misses a band. Its knob order is `columns`, `layout`, `drawPile`, `recycles`, `mixing`, `extraMoves`, `solutionLength`.

The lower bound is `Σ (1 + requiredCount) + draws + recycles` : the level's card count plus draws and recycles.

Activating a category stack costs one move (`docs/game-rules.md` §8.1), yet the bound holds: a generated deal has one face-up card per column, and each move puts at most one face-up card onto another, so a stack of n words took at least n moves to build.

### 3.4 Accept or retry

1. `validateLevelDefinition(level)` must pass.
2. `replaySolution` runs the solution from `initializeGameState(level)`: every action must validate and the final status must be `LEVEL_COMPLETED` with `movesUsed <= moves`.
3. A failed band check starts another construction attempt from the same random sequence, up to `ATTEMPTS_PER_SEED` (5) per seed.
4. If a seed fails, the application tries the next seed, up to 50 (`SEEDS_PER_REQUEST`), or for Custom until the time limit (section 4).
5. The optional `onAttempt` callback in `GenerateLevelOptions` receives every construction attempt: its number from 1, its `measureLevel` result, and the knobs it missed (empty when accepted). It never changes the result. `npm run measure:generation` uses it to report rejected attempts.

Steps 1 and 2 pass by construction; they guard against a generator bug.

## 4. Application flow

`createGeneratedGame(difficulty)`:

1. Read the save to get the previous level's categories. A failed read means none.
2. Draw seeds, generate each with the previous categories as `avoid`, and solve each level made (section 4.1), until the candidate limit is reached, `SEEDS_PER_REQUEST` seeds are drawn, or the quick play time limit (`QUICK_PLAY_TIME_LIMIT_MS`, 3000 ms) has passed. The solver checks the time between branches, as for Custom. Between seeds the search yields to the UI through the `GenerationClock` port, so the spinner keeps turning.
3. Pick the most interesting level (section 4.2) and save it as a fresh game with its own seed and return `{ levelId, failures }`. A save failure is listed and logged, not fatal. If no seed produced a level by then, throw `LevelGenerationFailedError` and leave the save as it was.

`createCustomGame(settings)`:

1. Save the settings in their own storage entry, before generating, so a timed-out set stays on screen. A failed save is listed, not fatal.
2. Read the save for the previous categories and load the word bank, as above.
3. Draw seeds and generate each with `customConfig(settings)` and the previous categories as `avoid`, and solve each level made, until the candidate limit is reached or the Custom time limit (`CUSTOM_TIME_LIMIT_MS`, 5000 ms) has passed. The solver checks the time between branches, so a level found late gets fewer branches. Time comes from the `GenerationClock` port: the app reads `performance.now`, which never goes back, and yields with a zero-delay `setTimeout`. After each seed the search yields to the UI, so a spinner keeps turning. Tests fake the clock.
4. If at least one level was made, save the most interesting as a fresh game with mode `custom` and return `{ levelId, failures }`. If none was made in time, throw `CustomGenerationTimedOutError` and leave the game save as it was. The error holds the attempt count, the most-missed check and the time limit used. Each construction attempt counts once against every knob it missed; a seed with `NO_COMPATIBLE_CATEGORIES` counts once against `categories`. A tie goes to the check that comes first in the order `categories`, then the knob order of section 3.3.

`loadCustomSettings()` returns the saved settings, or the starting values when the entry is missing or invalid. A failed read also gives the starting values, and the failure is listed.

`GameSession.load` for a `gen-` ID restores a matching save; otherwise it rebuilds the level from the ID with one seed and no `avoid`, and starts fresh. A malformed ID, or a custom ID without a matching save, throws `LevelNotFoundError`. The game screen shows "The game could not be loaded" for both failures (`docs/game-rules.md` §12.2).

The save envelope is version 2 and stores the full definition, so a game in progress survives a generator or word-bank change (`docs/level-format.md` §10).

### 4.1 Solver

`solveLevel(level, options)` in `src/domain/generation/solver.ts` scores a level by playing it. It is pure and seeded; it never calls `Math.random`.

- It plays only progress moves through `validateGameAction` and `gameReducer`: a matching `ASSIGN_WORD` whenever one exists, otherwise a random choice among `ACTIVATE_CATEGORY` (into the first empty slot), `DRAW_CARD` and `RECYCLE_WASTE`. Tableau moves, waste-to-tableau moves, incorrect associations and `GRANT_MOVES` are never played. The witness solution needs none of them (section 3.2).
- A branch ends `SOLVED` at `LEVEL_COMPLETED`, `OUT_OF_MOVES` when the budget (`level.moves`, or `maxMoves`) runs out, or `DEAD_END` when no progress move is valid or it makes a full pass through the draw pile and the waste (every card drawn once, plus one recycle) without an activation or assignment.
- Branches fork at choice points. The first branch records each random choice with more than one option; every later branch resumes a recorded choice point that still has an untried option, takes one, and plays on at random. Forking stops at `maxBranches` (default `BRANCH_LIMIT`, 10), when no untried option is left, or when `shouldStop()` returns true between branches.
- The result counts solved, dead-end and out-of-moves branches, the fewest moves of a solved branch, the best progress (cards assigned or removed) and the shortest solved path, which replays through `replaySolution`.

### 4.2 Choosing the most interesting level

`selectMostInterestingLevel(candidates, options)` in `src/domain/generation/level-selection.ts` ranks candidates by their solver results and returns the best with every ranked candidate.

- A candidate's relative move count is its fewest solved moves divided by its lower bound (section 3.3), so bigger levels gain nothing by size alone.
- Solved candidates rank by relative move count, then by dead-end branches. Unsolved candidates rank by dead-end branches, then by best progress. A full tie keeps the generation order.
- `UNSOLVED_RANK` puts the unsolved group after the solved one (`'last'`, the default) or before it (`'first'`).
- The knobs live together in `src/domain/generation/selection-config.ts`: `CANDIDATE_LIMIT` (10), `BRANCH_LIMIT` (10) and `UNSOLVED_RANK`. They, the two time limits and `SEEDS_PER_REQUEST` are the defaults; the app takes the values from the development options (`docs/game-rules.md` §12.4) at the start of each request. Scripts and sweeps use the defaults.

---

## 5. Measured behaviour (500-seed sweep)

- Category mixing: Easy 51.0% against a 45% target, Medium 57.3% against 55%, Hard 79.4% against 80%. All are inside the ±15-point band; 9% of Easy seeds need a second construction attempt for mixing.
- Recycles: Easy 0 or 1; Medium 0 or 1; Hard 1 or 2.
- Solution length (mean, max): Easy 137, 187; Medium 145, 195; Hard 183, 251. Draws make up about half.
- Slack: Easy +60.3%, Medium +35.3%, Hard +15.3%.
- Generation time in Node: Easy mean 4.4 ms, Medium 4.6 ms, Hard 6.6 ms; the sweep limit is 100 ms.
- Custom starting settings (`npm run measure:generation -- --seeds 500 --difficulty custom`): every base seed makes its level on the first seed, with no rejected attempt. Generation takes 6.4 ms on average (p90 8.0 ms, max 14.0 ms), far inside the time limit. Mixing 57.3% against 55%, slack +35.3%, solution length 158.8 on average.

### 5.1 Selection (`npm run measure:selection -- --requests 50 --difficulty easy,medium,hard,custom`)

Ten candidates and ten branches per request, unsolved last.

| | Easy | Medium | Hard | Custom start |
|---|---|---|---|---|
| Candidates with a solved branch | 96.8% | 68.0% | 18.6% | 69.8% |
| Branches: solved / dead end / out of moves | 43 / 51 / 6% | 22 / 49 / 28% | 5 / 78 / 17% | 24 / 56 / 20% |
| Relative moves, first candidate → winner (mean) | 1.19 → 1.45 | 1.13 → 1.31 | 1.02 → 1.07 | 1.10 → 1.29 |
| Winner solved | 100% | 100% | 92% | 100% |
| Request time in Node, mean (max) | 235 (349) ms | 298 (440) ms | 397 (578) ms | 275 (369) ms |

A solved branch can use at most `level.moves`, so the relative move count is capped near 1 + slack (Easy 1.60, Medium 1.35, Hard 1.15). Winners sit close to that cap: the selection favours levels whose best branch nearly ran out of moves. No Custom request reached the 5-second limit in Node; the iPhone is slower, and the device check decides.

Easy's mixing floor comes from its small tableau (4 columns, 14 adjacent pairs) and the many categories a level now holds: with a 30% target, half the first attempts missed the band, so Phase 12 moved the target to 45%. The order Easy < Medium < Hard holds; playtesting decides the rest. A change here is a generator change, not a config tweak.

## 6. Tests

- `tests/domain/generation/`: RNG, word-bank validator, config, custom settings, generator, replay, and a 50-seed property test per difficulty. It asserts validation, replay, the exact layout, the draw pile size (cards minus tableau), `extraMoves === 0` and every band.
- `tests/application/use-cases/create-custom-game.test.ts` and `load-custom-settings.test.ts`: the Custom search, its time limit and hint, the settings order and the failure listing, with a fake clock.
- `tests/domain/generation/solver.test.ts`, `solver-forking.test.ts` and `level-selection.test.ts`: the solver's action set, outcomes, forking and determinism, and the ranking. `create-generated-game.test.ts` and `create-custom-game.test.ts` cover choosing among candidates.
- `tests/sweeps/`: the 500-seed sweep per difficulty (`npm run test:generation`), including the 100 ms limit, and the selection sweep: 20 requests per difficulty, every winner's solver solution replays, at most 1500 ms per request on average in Node.
- `tests/infrastructure/data/word-bank.test.ts`: the shipped bank validates.
- `tests/infrastructure/clock/` and `tests/infrastructure/repositories/async-storage-custom-settings-repository.test.ts`: the system clock, and the stored Custom settings with their fallbacks.

## 7. Rules for changing the generator

- Never call `Math.random` in the domain and never weaken the replay check.
- A new layout, difficulty or word rule is a phase plan, not a quiet config edit.
- Bump `GENERATOR_VERSION` when the output for a seed changes; update the table in `docs/level-format.md` §11.2 in the same commit.
- A change to the solver, the ranking or `selection-config.ts` updates section 5.1 from `npm run measure:selection`.
- Keep the measured numbers in section 5 current after a sweep: take them from `npm run measure:generation`, which also reports rejected attempts and mixing before the band filters it.
