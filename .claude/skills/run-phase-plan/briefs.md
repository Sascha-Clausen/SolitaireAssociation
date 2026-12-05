# Thread briefs

Fill in `<…>`. Every brief starts with the shared header and ends with the shared report.

## Shared header

> You are the <ROLE> thread for work package <n> (<WP name>) of `<plan path>`. Do this package only; later packages belong to other threads. Do not stop to ask the user: decide, and list every decision in your report. Follow `AGENTS.md`, including its docs rules: docs record the current state, so add no "as built" notes, no test counts and no phase status to any doc except where `AGENTS.md` places them.
>
> Checkout mode: <shared: leave your changes uncommitted | separate: commit and push when you finish; never rewrite or force-push history>.
>
> Earlier threads of this package: <one line each: role, commit hash or "uncommitted", key decisions>.

## Implement

> Implement the scope of work package <n> as the plan states it, test-first.
>
> - For new behavior, run the `/tdd` skill. A change to expectations that existing tests already pin down cannot pass the TDD gate: write the changed test first, watch it fail, then change the code, and say in your report which changes went this way.
> - End **green**. The suites for the layers you touched pass, and `npm run typecheck` and `npm run lint` are clean. If the plan's split leaves this package red without part of a later one, take the smallest part forward that makes it green, and report what you took.
> - Measurements the plan asks for (sweeps, timings, mixing): take them from `npm run measure:generation -- --seeds <N>` and paste its report. Extend the script when it lacks a number; write no throwaway measuring test.

## Review

> Review work package <n> against the plan and improve it. Fix what you find. A behavior fix goes test-first.
>
> Check, and report on each:
>
> 1. **Scope**: the diff does everything the package's section asks for and nothing from later packages.
> 2. **Leftovers**: every identifier, field or rule the package removes is gone from `src`, `tests` and `docs` (grep for it).
> 3. **Green**: run the suites for the touched layers, then `npm run typecheck`, `npm run lint` and `npm run format:check`.
> 4. **Numbers**: run `npm run measure:generation` yourself, with more seeds than the implementer used, and compare. Rejected attempts, base seeds needing a later seed, and a gap between "mixing, first attempts" and "mixing, accepted" mean the band is hiding what the construction makes.
> 5. **Untested promises**: each behavior the docs promise for this package has a test that fails without it.
> 6. **Docs**: the docs match the code and follow the `AGENTS.md` docs rules. `npx jest tests/integration/architecture` passes.
>
> Judge every decision the implementer reported: keep it, or change it and say why.

## Commit

> Commit the reviewed work of package <n>.
>
> 1. Look at `git status` and `git diff`. Only this package's files are in the commit, and `.tdd/` is never in it.
> 2. Run `npm test`. If it fails, commit nothing: report the failure.
> 3. Commit with the message `<what changed, in the imperative> (<plan short name> WP<n>)`, matching `git log`. Make no other edits.

## Final gate

> Run the final gate for the phase. Change no code; if a check fails, report it and stop.
>
> 1. `npm run test:coverage`, then `node scripts/coverage-by-layer.mjs` for the per-layer table against the thresholds in `jest.config.js`.
> 2. `npx expo-doctor`.
> 3. `npx expo export --platform ios --output-dir <a temp folder outside the repo>`, so the repo's `dist/` stays untouched. Report the bundle size.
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
