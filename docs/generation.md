# Level Generation

**Status:** Current implementation reference

How the app builds a level on the device. The schema of the result is in `docs/level-format.md` §9; this document covers the algorithm, the difficulty knobs and the acceptance checks.

Generated levels are the only levels (`docs/adr/0026-generated-levels-are-the-only-levels.md`).

---

## 1. Determinism and identity

- `generateLevel(seed, mode, wordBank, options?)` is pure. `mode` is a difficulty or `custom`; `custom` needs `options.config`, from `customConfig` (section 2.1). It returns `{ ok: true, level, solution }` or `{ ok: false, reason }` (plus the knobs that missed their band for `KNOBS_OUT_OF_BAND`).
- The seed is an unsigned 32-bit integer. The application layer draws it from `Math.random` through the injected `SeedSource`; the domain never calls `Math.random`.
- The same `(seed, mode, word bank, GENERATOR_VERSION)` (the word bank is the one the Word bank player setting names when the level is built, `docs/level-format.md` §10), plus the config for `custom`, always produces the same level and solution. The optional `avoid` set is an input too: the app passes the previous level's categories.
- The ID is `gen-<mode>-<seed>`. With an unchanged generator and word bank and no `avoid`, a difficulty's ID alone rebuilds the level; with `avoid` it may not, and a custom ID never does: its settings are not in it (`docs/level-format.md` §9.4).
- A generated level exists only in memory and in the save envelope. It is never written to a file.

## 2. Config

`DIFFICULTY_CONFIG` in `src/domain/generation/difficulty-config.ts` is the single source of the knobs. The table in `docs/level-format.md` §9.2 must match it; a config test compares the two.

- `tableauLayout(config)` returns the face-down count of each column: `firstColumnFaceDown` for the first, then one more per column to the right. Every preset uses 2, so its columns hold `[2, 3, …, columns + 1]`.
- `tableauSize(config)` returns the tableau card count: face-down cards plus one face-up card per column.
- `wordsPerCategory` is a band, 3 to 9. Each picked category draws its own count from it.
- `maxWordRating` is the rarest word rating a level may use (`docs/level-format.md` §10.4): Easy 1, Medium 2, Hard and Custom 3, which is every word.
- `drawPile` is a band with a minimum (Easy 40, Medium and Hard 50) and no ceiling. The level's draw pile is its card count minus `tableauSize(config)`, so the card target is `tableauSize(config) + drawPile.min`: Easy 58, Medium 75, Hard 83.
- There is no `categories` knob: the count follows from the card target and the drawn word counts.
- `locks` and `keysPerLock` are bands (section 3.4). Easy holds `locks` at `{ min: 0, max: 0 }` and makes none, as before. Medium draws 1 to 2 locks with 1 to 2 keys each, Hard 3 to 4 locks with 1 to 3 keys each. The Custom generator takes both bands from its settings.
- `maxExtraMoves` is 0 for every difficulty: the witness solution equals the lower bound.
- `minSolutionLength` is a filter, not steering: a construction whose witness solution is shorter is rejected like any other missed band (the `solutionLength` knob). It is 0 for every preset, so the presets never reject on it.
- `steering.draw` is the only steering value. It is a tuning knob, not measured on the result: a lower chance makes levels that punish play without a plan.

Changing a knob means changing the table and the tests in the same commit.

### 2.1 Custom settings

`customConfig(settings)` in `src/domain/generation/custom-settings.ts` turns a `CustomSettings` value into a `DifficultyConfig` named `Custom`. The settings are whole numbers: percentages are stored as percent (55 is 55%), and `customConfig` divides them by 100. `isValidCustomSettings` accepts only whole values inside their range and on their step.

| Setting | Config field | Range | Step | Starting value |
|---|---|---|---|---|
| `foundationSlots` | `foundationSlots` | 1 to 6 | 1 | 3 |
| `columns` | `columns` | 3 to 8 | 1 | 5 |
| `firstColumnFaceDown` | `firstColumnFaceDown` | 0 to 6 | 1 | 2 |
| `drawPileMin` | `drawPile.min` | 5 to 120 | 5 | 50 |
| `recycles` | `recycles`, exact: `{ min: n, max: n }` | 0 to 4 | 1 | 1 |
| `mixing` | `mixing` (%) | 0 to 100 | 5 | 55 |
| `mixingTolerance` | `mixingTolerance` (percentage points) | 0 to 50 | 5 | 15 |
| `minSolutionLength` | `minSolutionLength` | 0 to 400 | 10 | 0 |
| `slack` | `slack` (%) | 0 to 200 | 5 | 35 |
| `drawChance` | `steering.draw` (%) | 0 to 100 | 5 | 40 |
| `locks` | `locks`, exact: `{ min: n, max: n }` | 0 to 4 | 1 | 0 |
| `maxKeysPerLock` | `keysPerLock`: `{ min: 1, max: n }` | 1 to 3 | 1 | 2 |

Words per category stay 3 to 9 and `maxExtraMoves` stays 0. A combination that makes no level within the time limit fails with a timeout (section 4); `isValidCustomSettings` does not reject it up front.

## 3. Algorithm

### 3.1 Pick the words

1. Shuffle the bank's categories with the seeded generator. Start from that order minus the `avoid` set.
2. Take categories one at a time, skipping any marked `neverTogether` with one already taken, and any whose name is rated above `maxWordRating` or that has fewer than 3 words within it. For each, draw a count from the `wordsPerCategory` band and cap it at the number of words within the limit; that is its `requiredCount`. Stop once the cards (`Σ (1 + requiredCount)`) reach the card target.
3. If the order runs out first, drop `avoid` and take again over the whole order; then fail with `NO_COMPATIBLE_CATEGORIES`.
4. Pick `requiredCount` words within the limit from each taken category.
5. Build cards with the ID conventions in `docs/level-format.md` §6.

### 3.2 Reverse construction

Start from the solved end state (every category complete, every card removed, all piles empty) and apply inverse steps until every card is back on the board. The forward solution is those steps in reverse order.

| Inverse step | Undoes | Allowed when |
|---|---|---|
| Un-complete + un-assign | The `ASSIGN_WORD` that completed a category | A slot is free. The category card and its words go into the slot, and one word leaves it immediately, so no intermediate state is over-full. |
| Un-assign | `ASSIGN_WORD` | The slot holds fewer words than `requiredCount`. |
| Un-activate | `ACTIVATE_CATEGORY` | The slot holds the category card and no words. |
| Un-draw | `DRAW_CARD` | The waste top goes face-down onto the draw pile. |
| Un-recycle | `RECYCLE_WASTE` | The waste is empty and the draw pile is not; `wastePile = [...drawPile].reverse()`, face-up. |

Rules for every placement on a column:

- **Capacity.** Column `i` takes `tableauLayout[i] + 1` cards in total. A card may only land on a column that still has room, and because tableau placements equal the total capacity, every column ends full.
- **Burying.** A card landing on a non-empty column turns the old top face-down. The first card on an empty column stays face-up. So each column ends with exactly one face-up card, on top.
- **Empty columns.** Empty columns are filled before tableau placements run out, so no column starts empty.
- **Mixing.** Each card lands on a column whose top is the same or another category, whichever brings the measured mixing closer to its target, among columns with room. It falls back to an empty column, then to any column with room.
- **Recycles.** Waste placements are split into `recycles + 1` non-empty groups. Between groups the whole waste is un-drawn and un-recycled, so every pass of the draw pile holds a card the solution uses.
- **Extra moves.** Every placement buries the old top, so no column ever has two face-up cards and the solution never moves a card between columns or from the waste to a column. The witness solution is exactly the lower bound.

The forward solution flips each face-down card when the card above it leaves, at no cost (`docs/game-rules.md` §5.5). Players may use tableau moves the witness does not need.

### 3.3 Budget and knob checks

1. `moves = ceil(solutionLength × (1 + slack))`.
2. `measureLevel` reports columns, `faceDownPerColumn`, `faceUpPerColumn`, draw pile size, recycles, mixing and extra moves.
3. `findOutOfBand` rejects a level that misses a band. Its knob order is `columns`, `layout`, `drawPile`, `recycles`, `mixing`, `extraMoves`, `solutionLength`, `locks`. `measureLevel` also reports the lock count.

The lower bound is `Σ (1 + requiredCount) + draws + recycles`: the level's card count plus draws and recycles.

Activating a category stack costs one move (`docs/game-rules.md` §8.1), yet the bound holds: a generated deal has one face-up card per column, and each move puts at most one face-up card onto another, so a stack of n words took at least n moves to build.

### 3.4 Place locks

Runs in each attempt once every other band passes, before validation and replay. With `locks.max` at 0 (Easy) it does nothing and draws no random number, so an Easy level stays what it was.

1. Replay the lock-free witness through `validateGameAction` and `gameReducer` and record, per card, when it first turns face-up (`faceUpAt`; -1 when dealt face-up) and, per tableau card, when the witness first touches it (`touchedAt`): the first action whose stack, card or destination top it is.
2. Draw the lock count from `locks`, and the colors with `random.shuffle(LOCK_COLORS)`.
3. Go through the tableau cards in shuffled order. For each candidate, its keys come from the tableau cards in other columns than the candidate that are not face-up at the deal, turn face-up before `touchedAt` of the candidate, and are not already a lock or a key; the key count is drawn from `keysPerLock`. A candidate without enough such cards is skipped.
4. If fewer locks than drawn can be placed, the attempt fails with the `locks` knob and the next attempt tries again. The generator never makes fewer locks than its band.

Every key turns face-up before its lock is first touched, so the witness opens every lock in time. A key may lie under another lock (a chain); a cycle cannot arise, because the witness order is one key order that works. `replaySolution` through the lock rules (`docs/game-rules.md` §13) is the proof. Locks add no witness moves, so the move budget is unchanged. The selection solver plays through the engine and so respects locks; the lock count does not change the ranking.

### 3.5 Accept or retry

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
3. Pick the most interesting level (section 4.2) as a fresh game with its own seed. Hold it in memory for the session that opens it, start its save in the background and return `{ levelId }`. A save failure is logged through the session logger, not returned, and is not fatal. If no seed produced a level by then, throw `LevelGenerationFailedError` and leave the save as it was.

`createCustomGame(settings)`:

1. Save the settings in their own storage entry, before generating, so a timed-out set stays on screen. A failed save is listed, not fatal.
2. Read the save for the previous categories and load the word bank, as above.
3. Draw seeds and generate each with `customConfig(settings)` and the previous categories as `avoid`, and solve each level made, until the candidate limit is reached or the Custom time limit (`CUSTOM_TIME_LIMIT_MS`, 5000 ms) has passed. The solver checks the time between branches, so a level found late gets fewer branches. Time comes from the `GenerationClock` port: the app reads `performance.now`, which never goes back, and yields with a zero-delay `setTimeout`. After each seed the search yields to the UI, so a spinner keeps turning. Tests fake the clock.
4. If at least one level was made, take the most interesting as a fresh game with mode `custom`. Hold it in memory for the session that opens it, start its save in the background and return `{ levelId }`. A failed read or write of the save or of the settings is logged, never returned. If none was made in time, throw `CustomGenerationTimedOutError` and leave the game save as it was. The error holds the attempt count, the most-missed check and the time limit used. Each construction attempt counts once against every knob it missed; a seed with `NO_COMPATIBLE_CATEGORIES` counts once against `categories`. A tie goes to the check that comes first in the order `categories`, then the knob order of section 3.3.

Both use cases take an optional `AbortSignal`. They check it before each seed and once more before saving; an aborted request throws `GenerationCancelledError` and writes no game save (the Custom settings of step 1 stay saved). A save that has already started is not undone.

`loadCustomSettings()` returns the saved settings, or the starting values when the entry is missing or invalid. A failed read also gives the starting values, and the failure is logged. `saveCustomSettings(settings)` saves on every change on the Custom screen, and a failed write is logged. Writes run in order and a read waits for them, so quick taps never leave an older value saved.

`GameSession.load` for a `gen-` ID opens a game that was just created from memory, once, even when its save failed. After that it restores a matching save; otherwise it rebuilds the level from the ID with one seed and no `avoid`, and starts fresh. A malformed ID, or a custom ID that is neither held nor saved, throws `LevelNotFoundError`. The game screen shows "The game could not be loaded" for both failures (`docs/game-rules.md` §12.2).

The save envelope is version 4 and stores the full definition, so a game in progress survives a generator or word-bank change (`docs/level-format.md` §8).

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
- The unsolved rank puts the unsolved group before the solved one (`first`) or after it (`last`). `MODE_SELECTION` sets it per mode: `first` for Medium and Hard, so near-random play does not win the chosen level, and `last` for Custom. The **Unsolved levels rank** option replaces it for every mode unless it is **By difficulty**, the default.
- `MODE_SELECTION` also caps the candidates: Easy makes one and plays it, whatever `CANDIDATE_LIMIT` is (`docs/adr/0052-each-difficulty-picks-its-level-its-own-way.md`).
- The knobs live together in `src/domain/generation/selection-config.ts`: `CANDIDATE_LIMIT` (10), `BRANCH_LIMIT` (10), `MODE_SELECTION`, the two time limits and `SEEDS_PER_REQUEST`. They are the defaults; the app takes the values from the advanced settings (`docs/game-rules.md` §12.4) at the start of each request. Scripts and sweeps use the defaults.

The decisions behind selection are `docs/adr/0006-solver-based-candidate-selection.md` and ADR-0052.

---

## 5. Measuring

- `npm run test:generation` runs the 500-seed sweep per difficulty: every level is inside its bands, replays its own solution, and generates in under 100 ms in Node (a slower call is timed once more, so a pause of the machine does not fail it).
- `npm run measure:generation -- --seeds 500 --difficulty easy,medium,hard,custom` reports every construction attempt, rejected ones included, and the mixing before the band filter.
- `npm run measure:selection -- --requests 50 --difficulty easy,medium,hard,custom` reports the selection outcomes: candidates with a solved branch, branch outcomes, relative moves and request time.
- Both measurements use the default word bank (ADR-0059).

Record measured numbers in the PR body, not in this file (`docs/adr/0032-agents-create-tickets-only-when-asked.md`).

### 5.1 Selection

A solved branch can use at most `level.moves`, so the relative move count is capped near 1 + slack (Medium 1.35, Hard 1.10). With `last`, winners sit close to that cap: the selection favours levels whose best branch nearly ran out of moves. With `first`, most winners have no solved branch; the witness still proves them solvable.

Easy's mixing target is 45%, not 30%. Its 4-column tableau has 14 adjacent pairs and many categories, and at 30% half the first attempts missed the band. Easy's mixing averages above its target, inside the band; this is a known limitation in `docs/architecture.md` §3.

---

## 6. Tests

- `tests/domain/generation/`: RNG, word-bank validator, config, custom settings, generator, replay, and a 50-seed property test per difficulty. It asserts validation, replay, the exact layout, the draw pile size (cards minus tableau), `extraMoves === 0` and every band.
- `tests/application/use-cases/create-custom-game.test.ts` and `load-custom-settings.test.ts`: the Custom search, its time limit and hint, the settings order and the logged failures, with a fake clock.
- `tests/domain/generation/solver.test.ts`, `solver-forking.test.ts` and `level-selection.test.ts`: the solver's action set, outcomes, forking and determinism, and the ranking. `create-generated-game.test.ts` and `create-custom-game.test.ts` cover choosing among candidates.
- `tests/sweeps/`: the 500-seed sweep per difficulty (`npm run test:generation`), including the 100 ms limit, and the selection sweep: 20 requests per difficulty with the default word bank (ADR-0059), every winner's solver solution replays, at most 1500 ms per request on average in Node. CI runs them only when a pull request changes `src/domain/`, `src/infrastructure/data/`, the word bank repository or the sweeps (ADR-0054).
- `tests/infrastructure/repositories/json-word-bank-repository.test.ts`: the shipped bank validates.
- `tests/infrastructure/clock/` and `tests/infrastructure/repositories/async-storage-custom-settings-repository.test.ts`: the system clock, and the stored Custom settings with their fallbacks.
- `tests/domain/generation/word-bank-import.test.ts`: the levels text parser and the merge of section 8.

## 7. Rules for changing the generator

- Never call `Math.random` in the domain and never weaken the replay check.
- A new layout, difficulty or word rule is planned with the user, in its SOL ticket if it has one, and recorded as an ADR. It is not a quiet config edit (`docs/adr/0004-deterministic-generation-proven-by-replay.md`).
- Bump `GENERATOR_VERSION` when the output for a seed changes, and update the table in `docs/level-format.md` §9.2 in the same commit.
- A change to the solver, the ranking or `selection-config.ts` is measured with `npm run measure:selection` before it merges, and the numbers go in the PR body.
- Keep measured numbers out of this file (section 5).

## 8. Extending the word bank

`npm run import:word-bank -- <file.txt>` merges a levels text file into `src/infrastructure/data/word-bank.json`. It is a dry run that prints a report; `--write` saves the bank, `--report <file>` also saves the report, and `--bank <file>` merges into another bank, such as the German, large or huge one. It exits 1 for unreadable lines and 2 when the bank, before or after the merge, is invalid. The pure parser and merge live in `src/domain/generation/word-bank-import.ts`; `scripts/import-word-bank.run.ts` runs them in Jest, like `measure:generation`, and `scripts/import-word-bank.mjs` writes the bank, formatted with the repo's Prettier config.

**Input.** Lines `Word Solitaire Associations Level <n>:` start a level and are otherwise ignored. A category line is `<Category name> : <word>, <word>, ...`, split on the first colon, then on commas. Each part is trimmed and its inner whitespace collapsed to one space. Blank lines, CRLF and a UTF-8 BOM are allowed. Any other line is an error with its line number, and nothing is merged.

**Merge**, in file order, so the first claim to a word wins:

1. A txt category matches a bank category when the names are equal ignoring case, or when its derived ID equals the bank ID; two file names with the same derived ID are one category too. The derived ID is the name in lower case, with every run of characters other than `a-z` and `0-9` turned into one hyphen, and no hyphen at either end (`Hot dog` → `hot-dog`). There is no singular, plural or synonym matching. A name that repeats in the file is one category.
2. A word is added to its category unless it is not plain text of the bank's language (`docs/level-format.md` §10.3), is already in that category ignoring case, or is in another category, in the bank or earlier in the file. Words never move between categories; a word owned by another category is skipped.
3. An existing category keeps its ID, name and words; new words are appended in file order.
4. A new category gets its name as written and the derived ID, and is appended after the existing ones. One left with fewer than 3 words is not added, and its words do not count as claimed, so a later category can take them.
5. `version` and `neverTogether` are kept as they are.

**Report.** New and extended categories with the words added; skipped words with the reason and, for a duplicate, the category that owns it; categories left out for too few words; and, for skipped duplicates, each pair of categories involved once, as a suggested `neverTogether` pair. A category left out names no pair. Pairs are only suggested, never added.

The merged bank must pass `validateWordBank`; otherwise nothing is written. Running the same file twice changes nothing. The import changes one bank; each German bank must mirror the English one of its size (`docs/level-format.md` §10), so add the same categories and as many words to the other by hand. Rate every new name and word in the ratings file of its language (`docs/level-format.md` §10.4). After a `--write`, run `npm run test:infrastructure` and `npm run test:generation`.
