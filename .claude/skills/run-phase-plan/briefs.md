# Thread briefs

Fill in `<…>`. Every brief starts with the shared header and ends with the shared report, except the review brief, which uses the report in `.claude/agents/wp-reviewer.md`.

## Shared header

> You are the <ROLE> thread for work package <n> (<WP name>) of `<SOL epic key>`. Do this package only; later packages belong to other threads. Do not stop to ask the user: decide, and list every decision in your report. Follow `AGENTS.md`, including its docs rules: docs record the current state, so add no "as built" notes, no test counts and no phase status, phase numbers or dates to any rule doc; decisions go to `docs/adr/`, where an ADR carries its own decision date and origin.
>
> Ticket <key>, copied from SOL: <the work package's summary and description, then the epic's description>. Work from this text; it is the plan.
>
> Checkout mode: <shared: leave your changes uncommitted | separate: commit and push when you finish; never rewrite or force-push history>.
>
> Earlier threads of this package: <one line each: role, commit hash or "uncommitted", key decisions>.

## Implement

> Implement the scope of work package <n> as the plan states it, test-first.
>
> - Run the `/tdd-cycle` skill for every behavior, new or changed. For a changed behavior, the cycle names the files of the tests that pin the old one with `--change`, so Red updates them instead of being skipped.
> - End **green**. The suites for the layers you touched pass, and `npm run typecheck` and `npm run lint` are clean. If the plan's split leaves this package red without part of a later one, take the smallest part forward that makes it green, and report what you took.
> - Measurements the plan asks for (sweeps, timings, mixing): take them from `npm run measure:generation -- --seeds <N>` and paste its report. Extend the script when it lacks a number; write no throwaway measuring test.

## Review

> Review work package <n> against the plan and improve it. Read `.claude/agents/wp-reviewer.md` and follow its body yourself, below the frontmatter; do not spawn it as a subagent. Its checklist and report replace the shared report. The implementer's report: <paste it>.

## Commit

> Commit the reviewed work of package <n>.
>
> 1. Look at `git status` and `git diff`. Only this package's files are in the commit, and `.tdd/` is never in it.
> 2. Run `npm test`. If it fails, commit nothing: report the failure.
> 3. Commit with the message `<what changed, in the imperative> (<plan short name> WP<n>)`, matching `git log`. Make no other edits.

## Final gate

> Run the final gate for the phase. Change no code; if a check fails, report it and stop. When every check passes, close the change in one commit: add an ADR under `docs/adr/` for each decision the plan settled that is worth keeping (`docs/adr/README.md` has the rule and the template), and run `npx jest tests/architecture`.
>
> 1. `npm run test:coverage`, then `node scripts/coverage-by-layer.mjs` for the per-layer table against the thresholds in `jest.config.js`.
> 2. `npx expo-doctor`, only if `package.json` changed in this phase. In a cloud session its network checks fail: report them as "run locally".
> 3. `npx expo export --platform android --output-dir <a temp folder outside the repo>`, so the repo's `dist/` stays untouched. Report the bundle size.
>
> Mark any failure caused by the environment, such as no network access, as such, and name the check to re-run on the user's machine.

## Shared report

> Report, in this order:
>
> 1. First line: the model and effort you ran on.
> 2. What you changed, file by file, with your commit hash or "uncommitted".
> 3. Checks: each command you ran and its result.
> 4. Decisions taken without the user, numbered.
> 5. Open items: tuning left (measured value against target), device checks, anything for the next thread.
