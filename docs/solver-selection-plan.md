# Phase 15 — Solver-based level selection plan

**Status:** Open. WP0 to WP4 are done; the WP5 device check is open.

**Goal:** Generated levels should be more fun to play. The app generates several candidate levels, runs a simple random solver on each, and keeps the most interesting one. A level is more interesting when its shortest solve takes many moves compared with its lower bound, and when it has dead ends.

The game rules do not change, and neither does the generator: `generateLevel(seed)` gives the same level for the same seed, so `GENERATOR_VERSION` stays 5. The app now chooses among several seeds. The winner is saved with its own seed, so its ID, its generation metadata and reloading stay correct. No new dependency and no development build are needed.

## Decisions

Decided by Erik on 2026-12-08.

| Topic | Decision |
|---|---|
| Solver policy | If a matching word can be assigned, the solver always assigns it. Otherwise it picks at random among activations, draws and recycles. |
| Action set | Only progress moves: `ASSIGN_WORD` (matching only), `ACTIVATE_CATEGORY`, `DRAW_CARD`, `RECYCLE_WASTE`. No tableau moves, no waste-to-tableau, no incorrect associations, no `GRANT_MOVES`. Every action still goes through `validateGameAction` and `gameReducer`. |
| Branches | Forks at choice points, `BRANCH_LIMIT` branches in total (default 10). See "Forking" below. |
| Dead end | A branch is a dead end when it makes a full pass through the draw pile and the waste without any activation or assignment, or when no action is possible. |
| Kill switch | A branch stops when it runs out of moves: `level.moves`, which is the witness length plus the difficulty's slack. |
| Move-count measure | Relative to the level's lower bound: `minSolvedMoves / lowerBound`, where `lowerBound` is the one `measureLevel` reports (cards + witness draws + recycles). |
| Ranking | `UNSOLVED_RANK` constant, `'last'` by default, `'first'` possible. With `'last'`: candidates with at least one solved branch come first, ordered by the highest relative move count. Unsolved candidates come after them. |
| Candidates | `CANDIDATE_LIMIT` candidates per request (default 10). |
| Custom time limit | `CUSTOM_TIME_LIMIT_MS` becomes 5000. |
| Tunables | `CANDIDATE_LIMIT`, `BRANCH_LIMIT` and `UNSOLVED_RANK` sit together in one source file, `src/domain/generation/selection-config.ts`, so they are easy to change while experimenting. `CUSTOM_TIME_LIMIT_MS` stays in `create-custom-game.ts`. |

### Choices this plan makes (Erik can overrule)

1. **Tie-break.** Among solved candidates with the same relative move count, more dead-end branches ranks higher, then the first generated. Unsolved candidates are ordered by dead-end branches, then by best progress (cards removed or assigned), then by generation order.
2. **Forking.** Branch 1 is a random playthrough that records each choice point (a state with more than one option left after the assign-first rule). Every later branch picks a recorded choice point at random, from any branch, that still has an untried option. It resumes from that state, takes the untried option and plays on at random, recording new choice points. Forking stops at `BRANCH_LIMIT` branches or when no untried option is left. States are immutable, so a choice point stores its state and the options already tried.
3. **What a dead end counts.** The candidate's dead-end score is the number of its branches that ended `DEAD_END`.
4. **Presets yield too.** `createGeneratedGame` gets the `GenerationClock` port and yields to the UI between candidates, so the picker spinner keeps turning. Presets have no time limit: they stop after `CANDIDATE_LIMIT` candidates or 50 seeds.
5. **Custom search.** Custom gathers candidates until it has `CANDIDATE_LIMIT` or 5 seconds have passed, and keeps the best one so far. It throws `CustomGenerationTimedOutError` only if no level was generated at all. The timeout text already reads the constant, so it will say "5 seconds".
6. **Determinism.** The solver's random stream comes from the candidate's seed, so the same level always gets the same score.

## Solver details

`solveLevel(level, options)` in `src/domain/generation/solver.ts`. It is pure and never calls `Math.random`.

- Options: `seed`, `maxBranches` (default `BRANCH_LIMIT`), `maxMoves` (default `level.moves`, an override for tests), `shouldStop` (checked between branches, for the Custom clock).
- Branch outcomes: `SOLVED`, `DEAD_END`, `OUT_OF_MOVES`.
- Dead-end check: count the draws and recycles since the last activation or assignment. When the count goes past the cards in the draw pile and the waste at that last activation or assignment, plus one recycle, the branch is a dead end.
- Result:

```ts
type SolverResult = {
  readonly branches: readonly SolverBranch[]; // outcome, moves used, progress
  readonly solvedCount: number;
  readonly minSolvedMoves: number | null;
  readonly deadEndCount: number;
  readonly outOfMovesCount: number;
  readonly bestProgress: number; // most cards removed or assigned in a branch
  readonly solution: readonly GameAction[] | null; // the shortest solved path
};
```

The shortest solved path lets tests replay it through `replaySolution`.

`src/domain/generation/level-selection.ts` holds `scoreCandidate` and `selectMostInterestingLevel(candidates, options)`. It returns the winner plus every scored candidate, so the measurement script can report both.

## Probe results (throwaway, not committed)

40 seeds per difficulty, 10 independent playthroughs each, in Node, on main at `0c20a4e`. These are not forks, so they only show the trend.

| Policy | Easy: levels solved | Medium | Hard | Dead-end branches | Time per candidate |
|---|---|---|---|---|---|
| Assign first + dead-end check | 40/40 | 29/40 | 7/40 | 775 of 1,200 | about 25 to 50 ms |

The best solve took about 1.13 times the lower bound on Easy and Medium, and 0.99 on Hard, so the solver can beat the witness by drawing less. Ten candidates take about 0.3 to 0.5 s in Node. The iPhone will be several times slower; WP4 measures it.

## Work packages

Docs first, then tests, then code (AGENTS.md workflow), through `/tdd-cycle`. Each package ends green on its suites. One PR for the phase.

### WP0: Docs

- This plan as `docs/solver-selection-plan.md`, registered in `tests/architecture/docs.test.ts`, and the Status in `AGENTS.md`.
- Later packages update `docs/generation.md` (§4 solver, scoring, preset and Custom selection; §5 numbers; §6 tests; §7 change rules) in the same commit as their code. `docs/level-format.md` §11.3 gets a one-line replacement (the file is at 442 of 445 lines, so replace text; do not append). `docs/architecture.md` gets a risk on selection time, mitigated by the measurement, the yields and the Custom time limit.

### WP1: Solver (domain)

- `selection-config.ts`, `solver.ts` as above.
- Tests in `tests/domain/generation/solver.test.ts`: assigns first when a match exists; solves the recycle fixture; `DEAD_END` on a crafted level whose slots fill with categories whose words cannot be reached; `DEAD_END` from the full-pass rule while draws are still possible; `OUT_OF_MOVES` with a low `maxMoves`; forks at a choice point and never tries the same option twice; stops at `maxBranches`, when options run out, and on `shouldStop`; deterministic for a seed; the shortest path replays to `LEVEL_COMPLETED`; does not solve a level that needs a tableau move (documents the progress-only rule).
- Done: `npm run test:domain` green.

### WP2: Scoring (domain)

- `level-selection.ts` with the ranking and tie-breaks above.
- Tests in `tests/domain/generation/level-selection.test.ts`: higher relative move count ranks higher; dead ends break a tie; with `'last'` every solved candidate beats every unsolved one, and with `'first'` the reverse; the unsolved order; the first generated wins a full tie; an empty list throws.
- Done: `npm run test:domain` green.

### WP3: Application and wiring

- `createGeneratedGame`: read `avoid` as now; draw up to 50 seeds and collect up to `CANDIDATE_LIMIT` levels, yielding between candidates; throw `LevelGenerationFailedError` if none; solve and score each; save the winner with its own seed through `freshGeneratedGame`. Dependencies gain `clock` and an optional `selection` override (`candidates`, `branches`, `unsolvedRank`) for tests.
- `createCustomGame`: save the settings first; gather and solve candidates until `CANDIDATE_LIMIT` or 5 seconds, with `shouldStop` reading the clock between branches; keep the best so far; yield between candidates; time out only if no level was made. The same optional `selection` override.
- Composition root: pass the clock to `createGeneratedGame`. The test services in `tests/support/ui/test-services.tsx` follow.
- Tests: existing first-seed tests use `selection: { candidates: 1, branches: 1 }`; new tests for the defaults, several candidates with the winner's seed saved, fewer candidates than the limit, the 50-seed failure, `avoid` still applied, yields between candidates; for Custom, the best so far kept when time runs out, the timeout only with no level, the 5-second limit, and a fake clock that advances on `now()` to reach `shouldStop`.
- Done: `npm run test:application`, `npm run test:presentation` and `npm run typecheck` green.

### WP4: Measurement

- `npm run measure:selection` (`scripts/measure-selection.mjs` and `scripts/measure-selection.measure.ts`), modelled on `measure:generation`. Per difficulty and for Custom's starting settings: the winner against the first candidate, the winner's relative move count and dead ends, the share of candidates with a solve, branch outcomes, selection time (mean, p90, max), and how often Custom hits 5 seconds.
- A small selection sweep in `tests/sweeps/` for time regressions, with its limit set from the measurement.
- Numbers go into `docs/generation.md` §5.

### WP5: Gate

- `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:coverage`.
- iPhone device check in Expo Go: Easy, Medium and Hard start with a turning spinner, and the wait is acceptable (note the time for Hard); a game reloads after an app restart; Custom with starting values generates within 5 seconds; an impossible Custom set shows the timeout after about 5 seconds; levels feel more interesting in a few plays.
- After the device check: delete this plan, add the Phase 15 row to `docs/history.md`, update the Status in `AGENTS.md` and add `measure:selection` to its Commands.
