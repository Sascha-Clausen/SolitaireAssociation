# ADR-0021: Agents create SOL tickets only when the user explicitly asks

- **Status:** Accepted
- **Decided:** 2026-12-12, by Erik
- **Origin:** PR #76
- **Bounded context:** Delivery workflow

## Context

ADR-0019 made Jira project SOL the home of tasks and plans, and said an agent starts a change by reading its ticket or creating one. Agents took that as an order. A planned change got a new ticket, a multi-package change got an epic with a child ticket per package, and `/ship-change` moved the new ticket through its statuses, whether or not the user had asked for a ticket. The user keeps the backlog in SOL and wants every ticket in it to be one they asked for. A ticket is also hard to take back: Jira has no undo, and a PR body or a plan may already link to it.

## Decision

- An agent creates a SOL ticket, epic or sub-task only when the user explicitly asks for one, in words. A skill, a plan, an ADR or another doc is never that ask. This holds for every agent, skill and thread.
- Jira project SOL stays the task tracker, and plans are still never committed as files. When the user names a ticket or asks for one, the plan is written in it. A multi-package change gets child tickets only if the user asks for them.
- With no ticket, the plan stays in the conversation: in the reply, or on the decision card that asks for the user's go.
- A ticket that exists is worked as before: the agent reads it, moves its status as the work advances and names it in the PR body. A change with no ticket has no ticket steps.
- When work turns up something worth tracking, the agent says so in its report and creates nothing.
- This supersedes ADR-0019. Its rule that an agent creates tickets does not stand. Its other rules stand and are restated here: the rule docs describe the current state, known limitations are listed in `docs/architecture.md` §3, a decision worth keeping gets an ADR in the PR that makes it, and the delivery record is git history and the PR body.

## Consequences

- No skill, agent or doc says "create the ticket". Where one needs a ticket or an epic, it takes the one the user supplies.
- Review keeps this rule; no test enforces it.
- An accepted ADR is not rewritten. A new decision gets a new ADR that marks the old one `Superseded by ADR-NNNN`.

## Rules

- `AGENTS.md`, "Plans and changes".
- `.claude/skills/ship-change/SKILL.md` and `.claude/skills/run-phase-plan/SKILL.md`.
