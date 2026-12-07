# Phase 13 — Category cap plan

**Status:** Open. WP0 to WP2 and the automated part of WP3 are done on one PR; the iPhone device check is open.

**Goal:** A category card in a tableau column becomes a **cap**. Words join a category only in a foundation slot. A category card may still be put on a fitting word run, but then nothing more can be added to that column. The capped run (its words with the category card on top) moves as one stack in one move, to a free column or a free foundation slot.

## The rule, as it will read in `docs/game-rules.md`

| Shape on top of the destination column | Word or word run arrives | Category card (alone) arrives | Capped run arrives |
|---|---|---|---|
| Empty column | allowed | allowed | allowed |
| Face-up word of the same category | allowed | allowed (caps the run) | allowed (Q1, decided) |
| Face-up category card (a cap, even with no words under it) | **rejected, new** | n/a (one card per category) | n/a |
| Other category or face-down | rejected | rejected | rejected |

| Capped run to the foundation | Result |
|---|---|
| Empty slot | Activates the category and assigns all its words, 1 move. Completes the category if the words reach `requiredCount` (today's §8.1). |
| Occupied slot | Rejected, 0 moves (today's behavior). |

Tap and drag stay equivalent: both build the same action, and VoiceOver destination hints follow the engine automatically (`isValidDestination` calls the validator).

New invariant (§11 #16, game-state and level validators): **in a tableau column, a face-up category card is the top card.** The "word–category–word" shape can no longer exist.

## What I checked

- **Move validator** (`src/domain/services/move-validator.ts`, `rules/tableau.ts`, `rules/stack.ts`): today `validateTableauDestination` only checks "empty or same-category face-up top", so a word can land on a category card, and a category card can sit mid-run (`findStackStart` explicitly lets a category card not end a run). Both move types (`MOVE_TABLEAU_STACK`, `MOVE_WASTE_TO_TABLEAU`) go through that one function, so the cap check lives there.
- **Activation / assignment**: activating a category stack and rejecting a word stack that holds a category already exist and need no change, only the wording "words above or below" becomes "words below".
- **Generator and solvability**: the witness solution of every generated level uses only draws, recycles, activations and assignments from a column top or the waste top. It never makes a tableau move, because every placement in reverse construction buries the old top (`docs/generation.md` §3.2). So every generated level stays solvable under the new rule with the same witness, and the seed output should not change: **no `GENERATOR_VERSION` bump** expected. The dormant inverse steps `UNMOVE_STACK` and `UNMOVE_WASTE` must still produce only legal forward moves, so `canTakeFrom` and the run check get the cap rule.
- **Shipped (dormant) levels**: level-001 to 003 have no face-up card above a face-up category card (checked by script) and their scripted solutions use no tableau moves. No change.
- **Presentation**: `destinationAction` already turns a capped-run drop on a slot into `ACTIVATE_CATEGORY`. A new rejection code must be added to `MOVE_REJECTION_CODES` in `use-game.ts`, or the rejection would be silent. "How to play" text (`strings.ts`) describes stacking and must change.
- **Tests that encode the old rule** and need `start --change`: `move-validator.test.ts` (`STACK_SPEC`: Flowers under Tulip), `game-reducer.test.ts` (`FULL_STACK_SPEC`: Flowers under Tulip and Rose), `ui/game/foundation.test.tsx` (`CATEGORY_STACK_SPEC`, `CATEGORY_RUN_SPEC`), plus any `stack.test.ts` case with a category mid-run. They are rewritten to the capped shape (words below, category on top); the behaviour they check stays.

## Open questions and recommendations

| # | Question | Recommendation |
|---|---|---|
| Q1 | Can a capped run move onto a same-category word run in another column, or only to an empty column? | **Decided by Erik on 2026-12-07: allowed.** A lone category card may go onto a word run (your rule 2), and a lone category card is just a capped run of one, so one rule covers both. The category stays on top, so no word is added to a category. The literal reading (empty column only) is the alternative. |
| Q2 | Can a capped run be split, or the category card taken back off? | **No.** As today (§5.2), a tap on any card of a run selects the whole run, so the capped run always moves whole. |
| Q3 | Does moving a capped run to a free slot complete the category? | **Yes,** if its words reach `requiredCount`, in that same move, as today's category-stack activation. |
| Q4 | Can a word go onto a lone category card in a column (no words under it)? | **No.** It is a cap too; words join it only in the foundation. |
| Q5 | Feedback when a word is dropped on a cap | **A specific message**, new code `DESTINATION_TOP_IS_CATEGORY`: "Words join a category only in a foundation slot." Other invalid moves keep the generic message. |
| Q6 | A saved game in progress whose board has a word on a category card | **Start that level fresh.** The new invariant makes such a save fail validation, and the existing fallback starts the same level again. Saves without that shape restore and play on under the new rule. No envelope change. |
| Q7 | A visual mark on capped columns? | **None.** The yellow category card on top already shows it. Revisit after the device check. |

## Work packages

Docs first, then tests, then code (AGENTS.md), through `/tdd-cycle`. One PR, one commit per package.

### WP0: Docs

- Register this plan in `tests/architecture/docs.test.ts` (`OPEN_PHASE_PLANS`, a line budget).
- `docs/game-rules.md`: §2 (replace "Category stack" with "Capped run"), §4.3, §5.2 (a category card is always the top of its run), §6.1 (new condition: the destination top is not a category card; a capped run may go onto a same-category word run), §6.3 rewritten, §7.2, §8.1 step 5 (words below), §8.2, §11 #16, and the rule table above. The file is at its 505-line budget, so trim §6.3/§8.2 or raise the budget in the same commit.
- `docs/level-format.md` §5.4: the new placement rule. `docs/generation.md` §3.2: the un-move rows get the cap condition.

### WP1: Domain rule (TDD)

- `validateTableauDestination` rejects a face-up category top with `DESTINATION_TOP_IS_CATEGORY` (covers tableau and waste moves). A capped run may go to an empty column or onto a same-category word run (Q1).
- `game-state-validator` and `level-validator`: invariant #16.
- `reverse-construction.ts`: `canTakeFrom` requires a word top; a run with a category card only at its top.
- Tests: one `it.each` matrix in `move-validator.test.ts` (stack shape: word, word run, lone category, capped run × destination: empty column, same-category word top, cap, empty slot, occupied slot × selected card: bottom, middle, top), the rewritten fixtures, validator cases, inverse-step cases, and the gameplay property test asserting #16 after every random legal action.
- Suites: `test:domain`, then `test:generation` (the 500-seed sweep must still replay every witness).

### WP2: Presentation (TDD)

- Add the code to `MOVE_REJECTION_CODES` with the Q5 message in `strings.ts`; update "How to play".
- RNTL tests, tap and drag: a word dropped on a cap is rejected with the message and costs 0; a category from the waste caps a word run; a capped run moves to an empty column and to an empty slot in one move, completing a full category.
- Suite: `test:presentation`.

### WP3: Gate

- Seed output is unchanged: seeds 1 to 500 per difficulty give byte-identical levels and solutions before and after, so `GENERATOR_VERSION` stays 5.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test:coverage`.
- iPhone device check in Expo Go: drag and tap a word onto a cap (rejected, message, VoiceOver hint absent), cap a run from the waste and from a column, move a capped run to an empty column and to a free slot, complete a category that way, restore a game saved before the change.
- After the device check: delete this plan, add the Phase 13 row to `docs/history.md`, update Status in `AGENTS.md`.
