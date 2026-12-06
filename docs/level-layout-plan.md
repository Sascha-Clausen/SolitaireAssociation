# Phase 12 — Level layout plan

**Status:** Open. WP1 and WP2 are merged; WP3 is in review (PR 3).

**Goal:** Generated levels get fewer, wider columns (Easy 4, Medium 5, Hard 6), categories of a random 3 to 9 words, and a draw pile of at least 50 cards. Games get longer on purpose: a level holds about 70 to 90 cards, and its shortest solution is about 130 to 170 moves.

The game rules do not change. A generated level is still an ordinary `LevelDefinition`, built by reverse construction and proven by replaying its witness solution. The engine already reads `requiredCount` per category, so categories of different sizes need no rule change. No new dependency and no development build are needed.

## Decisions

Decided by Erik on 2026-12-06.

| Topic | Decision |
|---|---|
| Columns | Easy 4, Medium 5, Hard 6. The staircase stays: column `i` starts with `i + 2` face-down cards under one face-up card. |
| Words per category | Each category of a level gets its own random count, 3 to 9, from the seeded generator, capped at the words the category has in the bank. `wordsPerCategory` leaves the config. |
| Draw pile | At least 50 cards, category cards included. No ceiling: the overshoot of up to one category is allowed. |
| Category count | Derived, not a knob. The generator adds compatible categories until the cards reach the tableau size plus 50. |
| Recycles | Easy allows 0 or 1. Medium and Hard keep 0–1 and ≥ 1. |
| Avoiding categories | The generator leaves out the previous level's categories. If the rest of the bank cannot reach the card target, the rule is dropped for that generation. This replaces trying up to 50 seeds until one avoids them. |
| Level IDs | With avoidance inside the generator, a `gen-` ID alone no longer rebuilds the same level. The version-2 save stores the full definition, so only a missing save is affected, and that starts a fresh game anyway. |
| Generator version | Bumped by every PR that changes what a seed gives: 3, 4, then 5. |
| Saves | No envelope change. Games in progress restore unchanged. |
| PRs | Three, merged one after another: WP1, WP2, WP3. |

## Numbers

| | Easy | Medium | Hard |
|---|---|---|---|
| Columns | 4 | 5 | 6 |
| Face-down cards per column | 2, 3, 4, 5 | 2–6 | 2–7 |
| Tableau cards | 18 | 25 | 33 |
| Cards needed (tableau + 50) | 68 | 75 | 83 |
| Categories, simulated min / mean / max | 8 / 10.4 / 14 | 9 / 11.5 / 15 | 10 / 12.6 / 17 |
| Draw pile, simulated | 50–58 | 50–58 | 50–58 |

The worst case, every category at 3 words, needs 21 categories on Hard. The shipped bank has 32 categories, and `neverTogether` leaves at most 23 that can be picked together, so it holds, only just. With today's bank (8 words in every category) the count is in effect 3 to 8; it reaches 9 as the bank grows.

## Work packages

Docs first, then tests, then code (AGENTS.md workflow), through `/tdd-cycle`. Each package ends green on its suites and is one PR.

### WP0: Docs

- This plan, registered in `tests/architecture/docs.test.ts`.
- Each later package updates `docs/level-format.md` §11 and §12.3, `docs/generation.md` and, for WP1, `docs/ui.md`, `docs/game-rules.md` §3.1 and `docs/architecture.md` in the same PR as its code. The docs describe what is merged, not what is planned.

### WP1: Columns 4 / 5 / 6 (PR 1)

- Config: `columns` 4 / 5 / 6; the exact `drawPile` becomes 12 / 17 / 21 (30, 42 and 54 cards minus 18, 25 and 33). `GENERATOR_VERSION` 3.
- Tests: `difficulty-config.test.ts` (values, `tableauLayout`, version), `generate-level.test.ts` layouts, `card-layout.test.ts` covers 4 to 7 columns (shipped levels keep 5 to 7).
- A 500-seed measure with the current bands accepts every base seed: mixing Easy 38.4%, Medium 56.0%, Hard 78.7%. No band changes.
- Card width on a 393-point iPhone: Easy 87, Medium 69, Hard 56 points. The foundation row, the waste fan and the rotated strip word fit (the strip font reaches its 14-point maximum).

### WP2: Random word counts (PR 2)

- `selectWords` draws each category's count with the seeded `Random`: `min(randomInt(3, 9), words.length)`. Never `Math.random`.
- `drawPile` is measured, not exact: cards minus tableau size. The "cards fill the layout" check becomes "cards are at least the tableau size". The `drawPile` knob checks a band.
- The lower bound is `Σ (1 + requiredCount) + draws + recycles`; the docs drop `categories × 6`.
- The word-bank validator's minimum words per category drops from 6 to 3.
- Category counts stay 5 / 7 / 9 in this package, so the draw pile is small until WP3.
- Tests: per-category counts within 3 to 9 and the bank cap, same seed same counts, property test and sweep with the measured pile.

### WP3: At least 50 in the draw pile (PR 3)

- `categories` leaves the config; `drawPile` becomes the band `{ min: 50, max: ∞ }`. `selectWords` adds compatible categories until the cards reach `tableauSize + 50`.
- Avoidance: `generateLevel` uses `avoid` first and drops it when the rest cannot reach the target. `createGeneratedGame` passes the saved level's categories as `avoid` and takes the first seed that generates; the 50-seed retry stays for failures.
- Word-bank validator: the minimum compatible set becomes the worst case of the hardest difficulty, `ceil((tableauSize(hard) + 50) / 4)` = 21 categories.
- Recycles: Easy `{ min: 0, max: 1 }`. Retune from `npm run measure:generation`: Easy's mixing target moves from 30% to 45%, because its 4-column tableau with many categories lands near 50%.
- The difficulty screen shows each difficulty's column count instead of its category count, which now varies per level.
- Tests: card target reached, avoidance with and without enough categories, the validator minimum, the 500-seed sweep and its 100 ms limit.

### WP4: Gate

- `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:coverage`.
- `docs/generation.md` §5 from a 500-seed `npm run measure:generation`.
- iPhone device check in Expo Go: an Easy, a Medium and a Hard level each start, wider cards fit the screen, the waste fan and the foundation row fit, a long level plays to the end or out of moves, and a game in progress from before the change still restores.
- After the device check: delete this plan, add the Phase 12 row to `docs/history.md`, update the Status in `AGENTS.md`.
