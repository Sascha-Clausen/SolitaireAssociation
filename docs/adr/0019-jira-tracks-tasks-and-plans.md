# ADR-0019: Jira project SOL tracks tasks and plans; git keeps decisions and the current state

- **Status:** Accepted
- **Decided:** 2026-12-11, by Erik
- **Origin:** `git log -- docs/adr/0019-jira-tracks-tasks-and-plans.md`
- **Bounded context:** Delivery workflow

## Context

Erik tracks the project's tasks in Jira, project SOL. Plans committed to git went stale: the twelve architecture guides under `docs/refactoring/` were all implemented by merged PRs, yet they stayed in the tree and still read as open work. Plans kept only in a thread end with the thread. Open work needs a status and a history that outlast one session, and the plan for a change belongs with the ticket that tracks it.

## Decision

- Jira project SOL is the task tracker. Open work is a SOL ticket. A plan is written in its ticket; a multi-package change gets a parent ticket with a child ticket per work package.
- Plans are not committed. `docs/` holds no plan files and no roadmap folders, and `tests/architecture/docs.test.ts` keeps `-plan.md` files out of the repository.
- The rule docs (`AGENTS.md`, `README.md` and the files directly under `docs/`) describe the current state. Known limitations stay in `docs/architecture.md` §3, and each one is tracked as a SOL ticket.
- A decision worth keeping gets an ADR under `docs/adr/` in the PR that makes it. The delivery record is git history and the PR body; the PR body names the SOL ticket it delivers.
- This supersedes ADR-0001, which kept plans in their threads. Its other rules stand and are restated here. Where an earlier ADR says a plan is planned "in the thread", read it as the plan's SOL ticket.

## Consequences

- An agent starts a change by reading its SOL ticket or creating one, and reads the ADR index before it changes an area the index covers.
- An agent writes plan text into the ticket, never into a file, a code comment or a doc.
- An accepted ADR is not rewritten. A new decision gets a new ADR that marks the old one `Superseded by ADR-NNNN`.
- The PR body lists the Android device checks. The user's merge after they pass is the gate, with no separate gate commit.

## Rules

- `AGENTS.md`, "Plans and changes".
