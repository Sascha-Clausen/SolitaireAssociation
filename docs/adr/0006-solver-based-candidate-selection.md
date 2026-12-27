# ADR-0006: Candidate levels are scored by a progress-only solver

- **Status:** Amended by ADR-0052
- **Decided:** 2026-12-08, by Erik
- **Origin:** PR #35 (plan in PR #33)
- **Bounded context:** Level generation (selection)

## Context

Before selection, the first seed that generated a level was the level that got played. Erik asked for generated levels that are more fun to play. The plan's measure: a level is more interesting when its shortest solve takes many moves compared with its lower bound, and when a random player runs into dead ends.

## Decision

- A request makes up to `CANDIDATE_LIMIT` (10) candidate levels, each from its own seed, and plays each one with a progress-only random solver.
- The solver assigns a matching word whenever one exists. Otherwise it picks at random among category activations, draws and recycles. It never makes tableau moves, waste-to-tableau moves or incorrect associations.
- Branches fork at choice points, up to `BRANCH_LIMIT` (10) per candidate. A branch that makes a full pass of the draw pile and the waste without progress is a dead end.
- The winner has the highest relative move count: the fewest solved moves divided by the lower bound. Solved candidates rank above unsolved ones (`UNSOLVED_RANK` is `'last'`), and dead ends break ties.
- The solver's random stream comes from the candidate's seed, so a level always gets the same score.
- Quick play stops at its time limit (3 s, a development option). Custom keeps the best candidate found within 5 s.

## Consequences

- Selection changes are generator changes. They need `npm run test:generation` and `npm run measure:selection`, and the measured numbers go in the PR body.
- The solver is a progress search, not a complete solver. Its scores are relative, not an absolute difficulty.
- A solved branch can use at most `level.moves`, so relative move counts sit near 1 + slack and the winners sit close to that cap (`docs/generation.md` §5.1). A scoring change must account for that.

## Rules

- `docs/generation.md` §4, §4.1 and §4.2.
