# ADR-0007: An incorrect association is a valid attempt that costs a move

- **Status:** Accepted
- **Decided:** 2026-12-10, by Erik (the Wrong association option)
- **Origin:** PR #42
- **Bounded context:** Game play

## Context

A word placed under the wrong category is a mistake the player should pay for. A rejected action is different: the engine refuses an illegal tap or drop, and the player loses nothing. Before the option existed, the incorrect association was the only mistake that cost a move. Erik decided to keep that cost configurable, and he decided against charging rejected moves.

## Decision

- The engine sorts an action into three outcomes. A valid action is applied and costs one move. A rejected action is not applied and costs zero. An incorrect association is a valid attempt: the word stays where it was, the result carries its own outcome for feedback, and the cost is one move.
- The cost of an incorrect association comes from the **Wrong association** option: `charge` (the default, one move) or `free` (zero). The reducer takes the cost as `MoveRules`. The solver, the replay and the generator keep it at one.
- `GameSession` reads the option at each action, so a change applies mid-game. A free association keeps the board and the counter, still shows its feedback, and adds no undo snapshot.
- Rejected moves are always free.

## Consequences

- Never treat an incorrect association as a rejection. It must return the incorrect outcome with its feedback, and it must cost what the option says.
- Changing the default cost changes `MoveRules` for every caller. The solver, the replay and the generator keep their value of one.

## Rules

- `docs/game-rules.md` §2, §8.2, §9 and §12.4.
