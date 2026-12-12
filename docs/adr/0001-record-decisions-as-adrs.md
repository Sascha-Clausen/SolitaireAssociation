# ADR-0001: Record decisions as ADRs; keep the docs to the current state

- **Status:** Superseded by ADR-0019
- **Decided:** 2026-12-11, by Erik
- **Origin:** PR #48 (plan and phase rules); the change that retired the phase history
- **Bounded context:** Delivery workflow

## Context

Each phase used to leave three records: a plan file under `docs/`, deleted at the phase gate; a row in a history table; and "as built" notes, phase numbers and device-check dates inside the rule docs. Agents read these on every change, and the history repeated what the git log and the PR bodies already hold. The documentation is for the agentic workflow only, so it should hold only what an agent needs to act correctly.

## Decision

- A decision worth keeping gets an ADR in `docs/adr/`, in the PR that makes it. It is worth keeping when it chooses between alternatives that a later change could reverse by mistake, sets a rule an agent could plausibly break, or fixes a constraint that outlives the PR.
- The rule docs (`docs/game-rules.md`, `docs/level-format.md`, `docs/generation.md`, `docs/ui.md`, `docs/architecture.md`) describe the current state. They carry no phase numbers, dates, device-check results or test counts.
- Plans are not committed. A plan for a multi-package change stays in its thread.
- The delivery record is git history and the PR body. The history table is retired.

## Consequences

- An agent reads the ADR index before it changes an area the index covers.
- An accepted ADR is not rewritten. A new decision gets a new ADR that marks the old one `Superseded by ADR-NNNN`.
- The PR body lists the Android device checks. The user's merge after they pass is the gate, with no separate gate commit.
- `tests/architecture/docs.test.ts` enforces line budgets for the docs and the ADRs, link and § references, the ADR index, and no plan files under `docs/`.

## Rules

- `AGENTS.md`, "Plans and changes".
