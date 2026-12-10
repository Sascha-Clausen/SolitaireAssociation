# Phase 19 — Option: do wrong associations cost a move? (plan)

**Status:** Approved by Erik (2026-12-10). Phase 18 (options, PR 41) is merged to master (b9b2584).

**Goal:** A new **Gameplay** row on the Options screen that decides whether an incorrect word association costs one move (today) or is free. Read at each action, like the Undo option, so a change applies at once, also mid-game.

**Scope (decided, §2.1):** "illegal moves" means **incorrect associations**, the only mistake that costs a move today. Rejected moves stay free.

## 1. What the code has today

Checked on `master` (b9b2584).

| Kind of mistake | Example | Cost today | Where |
|---|---|---|---|
| Rejected (invalid) action | stack with a face-down card, word on another category's column, anything on a cap, draw from an empty pile | 0, nothing saved | `validateGameAction` returns a rejection; `applyGameAction` returns it without calling the reducer (`docs/game-rules.md` §2, §9) |
| Incorrect association | Tulip dropped on Pets | 1, card stays put | `gameReducer` `ASSIGN_WORD` with `matchesCategory: false` deducts 1 and returns `INCORRECT_ASSOCIATION` |

- The cost of an incorrect association is hard-coded in the domain reducer (`game-reducer.ts`, `ASSIGN_WORD` branch).
- `gameReducer` is also used by the solver, solution replay and reverse construction. None of them makes an incorrect association, but they must keep today's rule.
- Undo (§10.6): an incorrect association pushes no snapshot and stays spent in both undo modes. The Phase 17 exploit check ("refund cannot make guesses free") rests on this.
- The How to play "Moves" text (`strings.rules`, "Every valid move costs one move. Invalid moves are free. An incorrect association still costs a move…") and `docs/architecture.md` (Move costs row) state the rule.

## 2. Decisions

### 2.1 What the option covers (decided 2026-12-10)

**Incorrect associations only.** Rejected moves stay free; making them cost a move is out of scope.

### 2.2 The option

| Section | Row | Key | Values | Default | Value text |
|---|---|---|---|---|---|
| Gameplay | Wrong association | `associationCost` | `charge` / `free` | `charge` (today) | "Costs 1 move" / "Free" |

- A choice option, like `undoMode`: added to `AppOptions`, `DEFAULT_APP_OPTIONS`, `CHOICE_OPTIONS`, `ChoiceOptionKey`. Reading is per field, so no storage version bump.
- Row placed first in Gameplay, above Undo, since Undo's text refers to it.
- Release builds use the default, so players keep today's rule.

### 2.3 Where the rule lives

The domain cannot read options. The reducer gets an optional rules argument whose default is today's rule:

```ts
// src/domain/models/move-rules.ts
export type MoveRules = { readonly incorrectAssociationCost: 0 | 1 };
export const DEFAULT_MOVE_RULES: MoveRules = { incorrectAssociationCost: 1 };

gameReducer(state, action, rules = DEFAULT_MOVE_RULES)
```

- Solver, replay and reverse construction call it without rules, so generation and the 500-seed sweep are untouched.
- `GameSession` gets `getAssociationCost?: () => AssociationCost` (default `charge`), like `getUndoMode`. `dispatch` reads it per action and passes the rules to `applyGameAction`, which passes them to the reducer. The composition root wires `() => appOptions.get().associationCost`.
- Rejected over a parameter on the validated action: the validator would then need the option too, and the rule is about cost, not legality.

### 2.4 Behaviour when free

- The outcome is still `INCORRECT_ASSOCIATION`, so the feedback hint "Tulip does not belong to Pets." still shows and VoiceOver still announces it. The card stays put. The move counter does not change.
- Nothing changed on the board, so the state is returned as is. It is still saved like any applied action (keeps `applyGameAction` simple; one redundant write).
- Still no undo snapshot (`isUndoable` unchanged): there is nothing to undo.
- At `OUT_OF_MOVES` the validator still rejects every gameplay action, so free guesses cannot happen with zero moves left. A free guess can never cause `OUT_OF_MOVES`.
- The How to play "Moves" text gets the rule from the options: "An incorrect association still costs a move, so choose carefully." becomes "Incorrect associations are free." when free.

### 2.5 Interaction with undo (charge/refund)

| Undo \ Association | `charge` (default) | `free` |
|---|---|---|
| `charge` | today | guesses free, undone moves stay spent |
| `refund` | today; guesses are the only lasting penalty | **no penalty at all**: guesses free and any card movement can be taken back for free |

- No code coupling: undo never restores `movesRemaining` from a snapshot, so a free guess between snapshots changes nothing.
- `docs/game-rules.md` §10.6 "They stay spent" becomes "They stay spent when they cost a move (§9)". The exploit note becomes: refund keeps guesses costly only while the association option charges.
- `free` + `refund` is a sandbox. It is a development option, so that is acceptable; no warning on the screen unless Erik wants one.

## 3. Work packages (TDD through `/tdd-cycle`)

- **WP0 — Open the phase.** Commit this plan as `docs/association-cost-plan.md`, add it to `LINE_BUDGETS` and `OPEN_PHASE_PLANS` in `tests/architecture/docs.test.ts`. Update `docs/game-rules.md` §2 (Incorrect association: "costs one move unless the option makes it free"), §8.2 (deduct one move → per §9), §9 (table row and closing line), §10.6 (stay spent wording, exploit note), §12.4 (new row); `docs/architecture.md` (Move costs and Options rows); AGENTS.md key decision "Incorrect word associations are a valid attempt: they cost one move…" → "…cost one move by default (option)".
- **WP1 — Domain rule.** `MoveRules`, reducer argument. Tests in `tests/domain/services/game-reducer.test.ts`: free leaves `movesRemaining` and status unchanged and still returns `INCORRECT_ASSOCIATION`; default still deducts 1; a fast-check property that with cost 0 an incorrect association returns a state equal to the input. Suite: `test:domain`.
- **WP2 — Option and session.** `associationCost` in `app-options.ts` (default, choice list, per-field read of a bad value), `getAssociationCost` in the session, `applyGameAction` passes the rules, composition root wiring. Tests: `tests/application/options/app-options.test.ts`, `tests/application/game-session.test.ts` (a change applies to the next dispatch mid-game; free + refund undo restores the move before the guess and leaves the counter at current + 1; no snapshot for a free guess). Suites: `test:application`, `test:infrastructure`.
- **WP3 — Screen and How to play text.** Options row, strings ("Wrong association", "Costs 1 move", "Free"), How to play "Moves" text reads the option through `useAppOptions`. RNTL tests in `tests/presentation/ui/options/` (row steps and saves; Reset restores Costs 1 move) and the How to play test. Suite: `test:components`, then `test:presentation`.
- **Gate.** `npm test`, lint, typecheck, format check. iPhone check in Expo Go: set Free, drop a word on the wrong category, see the hint and an unchanged counter; switch back mid-game and see it cost 1; relaunch keeps the setting; Reset restores it. Then a `docs/history.md` row, delete the plan, set Status in AGENTS.md.

Effort: small. About one session; WP1 and WP2 are a few lines each, most of the work is docs and tests.

## 4. Risks

- **Solver or replay picking up the option.** Avoided by the default argument; the sweep (`test:generation`) at the gate proves it.
- **Docs drift.** The cost "1" is stated in five places (§1); WP0 lists them all, and `docs.test.ts` keeps the line budgets.
- **Free + refund removes all challenge.** Intended for a dev option; noted in §2.5.

## 5. Out of scope

- Changing level budgets for free guesses (the generator never counts guesses).
- Charging rejected moves (decided against, §2.1).
- Any player-facing setting: the Options screen stays development-only.
