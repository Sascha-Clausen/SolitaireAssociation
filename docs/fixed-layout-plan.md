# Phase 11 — Fixed tableau layout implementation plan

**Status:** Implemented. WP0 to WP3 are done; in WP4 the automated gate passes and the iPhone device check is open. Comes after Phase 10 (level generation, `docs/level-generation-plan.md`).

**Goal:** Every generated level deals its tableau in the same staircase shape. The left-most column holds **2 face-down cards and 1 face-up card**, and each column to the right holds one more face-down card. With 7 columns, the right-most column holds 8 face-down cards and 1 face-up card.

The game rules do not change. A generated level is still an ordinary `LevelDefinition`, built by reverse construction and proven by replaying its witness solution. Only the generator's config, its tableau placement and its knob checks change. No new dependency and no development build are needed.

## Decisions

| Topic | Decision |
|---|---|
| Shape | Column `i` (0-based, left to right) starts with `i + 2` face-down cards and exactly 1 face-up card on top. `FIRST_COLUMN_FACE_DOWN = 2`. |
| Difficulties | Every difficulty uses the shape with its own column count: Easy 5, Medium 6, Hard 7. |
| Extra cards | Every difficulty uses **5 words per category** (6 cards per category). The number of categories grows; the draw pile holds the cards left over after the tableau is filled. |
| Draw pile | An exact size per difficulty: card count minus tableau size. No longer a random pick from a band. |
| Face-down cards | Every card that lands on a non-empty column turns the old top face-down. The first card on an empty column stays face-up. |
| Extra moves | None. The witness solution equals the lower bound (see "Extra moves"). `maxExtraMoves` becomes 0 and stays as a check. |
| Generator version | `GENERATOR_VERSION` becomes 2. The same seed gives a different level than before. |
| Saves | No change to the save envelope. A game in progress stores its full definition, so it restores unchanged. Rebuilding an old `gen-` ID with no matching save gives the new shape. |
| Word bank | No new words: 32 categories × 8 words covers 9 categories × 5 words. The validator's minimum category count rises from 5 to 9, the most a difficulty needs. |
| UI | No change. The foundation's `x / requiredCount` label already handles 5 words. The device check covers the taller columns. |

## Difficulty

| Knob | Easy | Medium | Hard |
|---|---|---|---|
| Categories | 5 | 7 | 9 |
| Words per category | 5 | 5 | 5 |
| Cards (categories × 6) | 30 | 42 | 54 |
| Tableau columns | 5 | 6 | 7 |
| Face-down cards per column, left to right | 2, 3, 4, 5, 6 | 2, 3, 4, 5, 6, 7 | 2, 3, 4, 5, 6, 7, 8 |
| Tableau cards (face-down + one face-up per column) | 20 + 5 = 25 | 27 + 6 = 33 | 35 + 7 = 42 |
| Draw pile size (cards − tableau) | 5 | 9 | 12 |
| Recycles in the solution | 0 | 0–1 | ≥ 1 |
| Category mixing | ~30% | ~55% | ~80% |
| Slack over the solution length | +60% | +35% | +15% |
| Max extra moves (`maxExtraMoves`) | 0 | 0 | 0 |

Each draw pile size lies inside its Phase 10 band (4–6, 7–9, 10–12). Recycles, mixing and slack keep their Phase 10 targets as starting values; WP3 tunes them against the sweep.

The lower bound becomes `Σ (1 + requiredCount) + draws + recycles` = `categories × 6 + draws + recycles`: Easy 30, Medium 42 and Hard 54, plus draws and recycles.

## How generation changes

Changes to "How generation works" in `docs/level-generation-plan.md`. Step 1 (pick the words) only changes its counts. Steps 3 and 4 (budget, knobs, accept or retry) are unchanged apart from the knobs below.

### Config (`src/domain/generation/difficulty-config.ts`)

- `categories` becomes 5 / 7 / 9 and `wordsPerCategory` becomes 5.
- `maxFaceDownPerColumn` is removed. A pure helper `tableauLayout(config)` returns the face-down count of each column (`[2, 3, …, columns + 1]`), and `tableauSize(config)` returns the tableau card count (face-down cards plus one per column).
- `drawPile` becomes a single size: `categories × (wordsPerCategory + 1) − tableauSize(config)`. A config test checks this for every difficulty, and that the size is at least 1 more than the most recycles the generator aims for, so every pass of the draw pile holds a card the solution uses.
- `steering.faceDown` and `steering.extraMove` are removed; `steering.draw` stays.
- `maxExtraMoves` is 0 for every difficulty.
- `GENERATOR_VERSION` becomes 2.

### Reverse construction (`src/domain/generation/generate-level.ts`)

- **Draw pile.** `wasteTarget` is the config's draw pile size, no longer a random pick from a band. Each card leaving the foundation still goes to the waste with probability `wasteLeft / placementsLeft`. So exactly `tableauSize` cards go to the tableau.
- **Capacity.** Column `i` takes `tableauLayout[i] + 1` cards in total. A card may only land on a column that still has room. Because tableau placements equal the total capacity, every column ends full.
- **Empty columns.** As in Phase 10, empty columns are filled before the tableau runs out of cards. The first card on an empty column is face-up.
- **Burying.** Every card that lands on a non-empty column turns the old top face-down (`turnFaceDown: true`). The column's top is then its only face-up card, and every card below it is face-down. So `canTurnTopFaceDown` always holds for the next card, and each full column ends as the staircase step.
- **Mixing.** Each card for the tableau still lands on a top of the same or another category, whichever brings the mixing closer to its target. It only chooses among columns with room left. When no column with room keeps the mixing on course, it falls back to an empty column, then to any column with room.
- **Recycles.** Unchanged: the waste placements are split into `recycles + 1` non-empty groups.

### Extra moves

Phase 10's extra moves need a face-up single-category run of at least 2 cards at the top of a column:

- **Un-move stack:** its source column must keep a face-up top of the same category.
- **Un-move waste:** has the same need.

With every placement burying the old top, no column ever has two face-up cards, so neither step can apply. The generator stops trying them:

- `pickExtraMove` and `topRunLength` are removed from `generate-level.ts`.
- The witness solution is then exactly the lower bound.
- `maxExtraMoves = 0` keeps that checked.

The inverse steps `UNMOVE_STACK` and `UNMOVE_WASTE` stay in `reverse-construction.ts` with their tests. They are general and a later phase may use them.

The forward solution still flips each face-down card when the card above it leaves, at no cost (`docs/game-rules.md` §5.5). Players are free to use tableau moves the witness does not need.

### Knobs (`measureLevel`, `findOutOfBand`)

- `LevelMeasurements.maxFaceDownPerColumn` is replaced by `faceDownPerColumn: readonly number[]` and `faceUpPerColumn: readonly number[]`.
- The knob `maxFaceDownPerColumn` is replaced by `layout`. It passes only when `faceDownPerColumn` equals `tableauLayout(config)` and every entry of `faceUpPerColumn` is 1. Invariant 11 (face-down below face-up) already holds for every valid level, so the face-up card is the top.
- The `drawPile` knob checks the exact size.
- The knob order is `columns`, `layout`, `drawPile`, `recycles`, `mixing`, `extraMoves`.

## Work packages

Docs first, then tests, then code (AGENTS.md workflow). Each package is built with `/tdd` cycles and ends green on its suite.

### WP0: Docs

- [x] This plan.
- [x] `docs/level-format.md`: §11.1 (`requiredCount` 5), §11.2 difficulty table, §11.3 lower bound and the fixed shape, §12.3 minimum category count.
- [x] `docs/level-generation-plan.md`: note that Phase 11 supersedes the difficulty table, the face-down rule, the draw pile steering and the extra moves.
- [x] `docs/game-rules.md`: §3.1 mentions the generated levels' starting layout.
- [x] `docs/implementation-plan.md`: Phase 11 entry and status.
- [x] `AGENTS.md`: status, project documents and testing rules.

### WP1: Config and word bank (TDD)

- `tests/unit/domain/generation/difficulty-config.test.ts`: the new values; `tableauLayout` and `tableauSize` for 5, 6 and 7 columns; `drawPile` equals cards minus tableau size for every difficulty; `maxExtraMoves` is 0; `GENERATOR_VERSION` is 2.
- `tests/unit/domain/generation/word-bank.test.ts`: a bank needs at least 9 categories, and `neverTogether` must still allow 9 to be picked together.
- Then `difficulty-config.ts` and `MIN_CATEGORIES = 9` in `word-bank.ts`.
- Run `npm run test:domain` and `npm run test:infrastructure` (the shipped bank must still validate).
- As built: `drawPile` became a single number here, so its two generator uses moved with it (`wasteTarget = config.drawPile`, and the `drawPile` knob checks the exact size). `maxFaceDownPerColumn` and `steering.faceDown` / `steering.extraMove` stay in the config until WP2, because the current tableau placement still reads them.

### WP2: Generator (TDD)

- `tests/unit/domain/generation/generate-level.test.ts`:
  - `measureLevel` reports face-down and face-up counts per column.
  - `findOutOfBand` reports `layout` for a wrong face-down count, a column with two face-up cards, or an empty column; and `drawPile` for a size other than the exact one.
  - The 50-seed property test per difficulty asserts the exact staircase, the exact draw pile size, and `extraMoves === 0`, besides validation and replay.
- Then change `construct` and `placeOnTableau`, and remove `pickExtraMove`, `topRunLength`, `maxFaceDownPerColumn` (config and knob) and the removed steering fields. The exact draw pile size and its knob are already done in WP1.
- Run `npm run test:domain`.
- As built: `maxFaceDownPerColumn`, `steering.faceDown` and `steering.extraMove` are gone, so `steering` holds only `draw`. `measureLevel` reports `faceDownPerColumn` and `faceUpPerColumn`, and the `layout` knob replaces `maxFaceDownPerColumn`. Placement chooses among columns with room, and each card that lands on a column turns its old top face-down. `pickExtraMove`, `topRunLength` and `canBury` are removed, so the witness solution equals the lower bound. The existing sweep (`npm run test:generation`) passes unchanged with the shipped config. `generateLevel` throws for a tuned config whose tableau size plus draw pile is not its card count, because placement would otherwise run out of room or leave a column short.

### WP3: Sweep and tuning

- `npm run test:generation`: 500 seeds per difficulty, each accepted within 50 seeds and under 100 ms.
- If seeds miss bands, tune `mixing`, `mixingTolerance`, `recycles` or `steering.draw` in the config, then update the tables in this plan and `docs/level-format.md` §11.2 together. Easy's ~30% mixing is the most likely to need it: the room left in each column narrows the choice of where a card can land.
- Record the tuned values and the measured generation times here.
- As built: no tuning was needed, so the config and the knob tables above are unchanged. `npm run test:generation` passes all 9 tests. Every base seed is accepted at offset 0 for each difficulty, so the 50-seed fallback never ran.
- Over 10,000 seeds per difficulty (a one-off script, not kept in the repo), every seed is accepted. The first construction of a seed misses its mixing band in 0.2% of Easy seeds and never in Medium or Hard, so retries are rare.
- Generation time per level (Jest on Node, 10,000 seeds, two runs): Easy mean 1.2 ms, max 4 ms; Medium mean 2.1 ms, max 8 ms; Hard mean 3.6 ms, max 10 ms. The limit is 100 ms. The device check still has to confirm the under-half-a-second target on Hard.
- Realised values on the 500 sweep levels, against the target: category mixing Easy 36.5% (30%), Medium 55.3% (55%), Hard 78.2% (80%). Recycles: Easy 0; Medium 0 (254 levels) or 1 (246); Hard 1 (256) or 2 (244). The draw pile is exact. Slack: Easy +60%, Medium +35.5%, Hard +15.6%.
- Easy's mixing sits about 6 points above its 30% target, inside its 15 to 45% band, and stays untuned. The room limit sets a floor that the `mixing` knob cannot steer below. Measured on the 500 Easy base seeds with the band switched off, the mean realised mixing is 33.9% for a target of 25%, 31.6% for 20%, and 24.2% for 0%. A 30% mean would need a target near 12%, and the band (target ±15) would then reject the seeds that land above 27%. Reaching 30% needs a generator change, such as a steering target apart from the band center or a different empty-column chance, not a config tweak. The order Easy < Medium < Hard holds (36.5 < 55.3 < 78.2), so it waits for playtesting.

### WP4: QA gate

- [x] Automated gate (see "Verification"). `npm test` passes (92 suites, 1079 tests, including the 500-seed sweep per difficulty), and so do `npm run typecheck`, `npm run lint` and `npm run format:check`. On master after the squash merge (`43116d2`, with PR #5's 3 extra tests), `npm run test:coverage` passes 1082 tests with every threshold met (98.52% lines overall), `npx expo-doctor` passes 20/20 and `npx expo export --platform ios` bundles.
- [ ] Device check (see "Verification"), recorded in the Phase 11 section of `docs/implementation-plan.md`. **Open:** not yet run on an iPhone.
- [x] Update the Phase 11 status in this plan, `docs/implementation-plan.md` and `AGENTS.md`.

## Verification

- **During development:** `npm run test:domain` for the config and generator, then `npm run test:generation`. `npm run test:infrastructure` for the word bank. `npm run test:presentation` if a component test depends on a generated level's shape.
- **At the end, once:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:coverage` (domain ≥ 95, application ≥ 90, infrastructure ≥ 85, presentation ≥ 80), `npx expo-doctor`, `npx expo export --platform ios`.
- **iPhone in Expo Go:**
  - each difficulty deals the staircase (2 face-down cards on the left, one more per column);
  - the tallest columns fit without clipping: Hard's 8 face-down cards on 7 columns, and Easy's 6 face-down cards on the wider 5-column cards, also after a few cards are stacked on them;
  - play one level to completion at each difficulty;
  - generation still feels instant (under half a second on Hard);
  - a game in progress from before the update continues with its old layout.

## Risks

| Risk | Mitigation |
|---|---|
| The room limit pushes mixing out of its band, so more seeds fail | The sweep (WP3) shows it; mixing and its tolerance are tunable in one config. WP3: every level stays in band, but Easy lands at 36.5% and the knob cannot steer it lower. |
| `NO_COMPATIBLE_CATEGORIES` for 9 categories | The bank has 32 categories and 17 `neverTogether` pairs; the validator now requires that 9 can be picked together; the sweep checks Hard. |
| Generation slows down with 54 cards | The sweep's 100 ms limit per level; device check. |
| Difficulties feel alike, because the face-down depth is fixed and there are no extra moves | Difficulty still comes from category count, mixing, recycles and slack. Tune after playtesting. |
| Tall columns do not fit on small iPhones | A card covering a face-down card leaves only a strip of about 27% of the card height showing (`stackCardOffset` in `src/presentation/layout/card-layout.ts`). Device check. |

## Out of scope

A different shape per difficulty, extra moves that keep the shape (for example temporary runs that a later step breaks up again), layout changes, and new words in the bank.
