# Level Generation

**Status:** Current implementation reference
**Last updated:** 2026-12-06

How the app builds a level on the device. The schema of the result is in `docs/level-format.md` §11; this document covers the algorithm, the difficulty knobs and the acceptance checks.

Generated levels are the only levels the player sees. The three shipped levels, level select and progress are dormant: kept, wired and tested, but not shown.

---

## 1. Determinism and identity

- `generateLevel(seed, difficulty, wordBank, options?)` is pure. It returns `{ ok: true, level, solution }` or `{ ok: false, reason }` (plus the knobs that missed their band for `KNOBS_OUT_OF_BAND`).
- The seed is an unsigned 32-bit integer. The application layer draws it from `Math.random` through the injected `SeedSource`; the domain never calls `Math.random`.
- The same `(seed, difficulty, word bank, GENERATOR_VERSION)` always produces the same level and solution. `GENERATOR_VERSION` is 4.
- The ID is `gen-<difficulty>-<seed>`. With an unchanged generator and word bank, the ID alone rebuilds the level.
- A generated level exists only in memory and in the save envelope. It is never written to `src/infrastructure/data/levels/`.

## 2. Config

`DIFFICULTY_CONFIG` in `src/domain/generation/difficulty-config.ts` is the single source of the knobs. The table in `docs/level-format.md` §11.2 must match it; a config test compares the two.

- `tableauLayout(config)` returns the face-down count of each column: `[2, 3, …, columns + 1]`.
- `tableauSize(config)` returns the tableau card count: face-down cards plus one face-up card per column.
- `wordsPerCategory` is a band, 3 to 9. Each picked category draws its own count from it.
- `drawPile` is a band. The level's draw pile is its card count minus `tableauSize(config)`; the band's minimum is `categories × (wordsPerCategory.min + 1) − tableauSize(config)`.
- `maxExtraMoves` is 0 for every difficulty: the witness solution equals the lower bound.
- `steering.draw` is the only steering value. It is a tuning knob, not measured on the result.
- A config whose smallest card count, `categories × (wordsPerCategory.min + 1)`, is below `tableauSize` is rejected, because placement would leave a column short.

Changing a knob means changing the table and the tests in the same commit.

## 3. Algorithm

### 3.1 Pick the words

1. Start from every bank category, minus the optional `avoid` set (tests and tuning only; the app never passes one). If too few remain, ignore `avoid`.
2. Pick categories one at a time with the seeded generator, skipping any marked `neverTogether` with one already picked. If too few remain, retry over the whole bank; then fail with `NO_COMPATIBLE_CATEGORIES`.
3. For each picked category, in order, draw a count from the `wordsPerCategory` band, cap it at the category's word count, and pick that many of its words. The count is the category's `requiredCount`.
4. Build cards with the ID conventions in `docs/level-format.md` §6.

### 3.2 Reverse construction

Start from the solved end state — every category complete, every card removed, all piles empty — and apply inverse steps until every card is back on the board. The forward solution is those steps in reverse order.

| Inverse step | Undoes | Allowed when |
|---|---|---|
| Un-complete + un-assign | The `ASSIGN_WORD` that completed a category | A slot is free. The category card and its words go into the slot, and one word leaves it immediately, so no intermediate state is over-full. |
| Un-assign | `ASSIGN_WORD` | The slot holds fewer words than `requiredCount`. |
| Un-activate | `ACTIVATE_CATEGORY` | The slot holds the category card and no words. |
| Un-move stack | `MOVE_TABLEAU_STACK` | A face-up single-category run moves from one column top to another. The source must stay empty or keep a face-up same-category top. |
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
3. `findOutOfBand` rejects a level that misses a band. Its knob order is `columns`, `layout`, `drawPile`, `recycles`, `mixing`, `extraMoves`.

The lower bound is `Σ (1 + requiredCount) + draws + recycles` : the level's card count plus draws and recycles.

Activating a category stack costs one move (`docs/game-rules.md` §8.1), yet the bound holds: a generated deal has one face-up card per column, and each move puts at most one face-up card onto another, so a stack of n words took at least n moves to build.

### 3.4 Accept or retry

1. `validateLevelDefinition(level)` must pass.
2. `replaySolution` runs the solution from `initializeGameState(level)`: every action must validate and the final status must be `LEVEL_COMPLETED` with `movesUsed <= moves`.
3. A failed band check starts another construction attempt from the same random sequence, up to `ATTEMPTS_PER_SEED` (5) per seed.
4. If a seed fails, the application tries the next seed, up to 50 (`SEEDS_PER_REQUEST`).
5. The optional `onAttempt` callback in `GenerateLevelOptions` receives every construction attempt: its number from 1, its `measureLevel` result, and the knobs it missed (empty when accepted). It never changes the result. `npm run measure:generation` uses it to report rejected attempts.

Steps 1 and 2 pass by construction; they guard against a generator bug.

## 4. Application flow

`createGeneratedGame(difficulty)`:

1. Read the save to get the previous level's categories. A failed read means none.
2. Draw up to 50 seeds, generate each without `avoid`, and take the first level that reuses none of the previous categories. If none avoids them, take the first level made.
3. Save a fresh game and return `{ levelId, failures }`. A save failure is listed and logged, not fatal. If no seed produced a level, throw `LevelGenerationFailedError` and leave the save as it was.

`GameSession.load` for a `gen-` ID restores a matching save; otherwise it rebuilds the level from the ID with one seed and starts fresh. A malformed ID throws `LevelNotFoundError`. The game screen shows "The game could not be loaded" for both failures (`docs/game-rules.md` §12.2).

The save envelope is version 2 and stores the full definition, so a game in progress survives a generator or word-bank change (`docs/level-format.md` §10).

## 5. Measured behaviour (500-seed sweep)

- Category mixing: Easy 37.5% against a 30% target, Medium 55.6% against 55%, Hard 78.8% against 80%. All are inside the ±15-point band; 6% of Easy seeds need a second construction attempt for mixing.
- Recycles: Easy 0; Medium 0 or 1; Hard 1 or 2.
- Solution length (mean, max): Easy 51, 72; Medium 77, 118; Hard 114, 172.
- Slack: Easy +60.8%, Medium +35.6%, Hard +15.4%.
- Generation time in Node: Easy mean 1.5 ms, Medium 1.8 ms, Hard 3.9 ms; the sweep limit is 100 ms.

Easy's mixing floor comes from the room left in each column, not from the `mixing` knob: measured with the band off, a 30% mean needs a target near 12%, which the band would then reject. The order Easy < Medium < Hard holds, so this waits for playtesting. A change here is a generator change, not a config tweak.

## 6. Tests

- `tests/domain/generation/`: RNG, word-bank validator, config, generator, replay, and a 50-seed property test per difficulty. It asserts validation, replay, the exact layout, the draw pile size (cards minus tableau), `extraMoves === 0` and every band.
- `tests/sweeps/`: the 500-seed sweep per difficulty (`npm run test:generation`), including the 100 ms limit.
- `tests/infrastructure/data/word-bank.test.ts`: the shipped bank validates.

## 7. Rules for changing the generator

- Never call `Math.random` in the domain and never weaken the replay check.
- A new layout, difficulty or word rule is a phase plan, not a quiet config edit.
- Bump `GENERATOR_VERSION` when the output for a seed changes; update the table in `docs/level-format.md` §11.2 in the same commit.
- Keep the measured numbers in section 5 current after a sweep: take them from `npm run measure:generation`, which also reports rejected attempts and mixing before the band filters it.
