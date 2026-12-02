# WP 7 — Coverage Thresholds and Definition of Done

**Context budget:** Read only the files listed. Do not add features or refactor production code.

## Goal

Measure coverage per layer, close real behavior gaps, lock the documented targets into `jest.config.js`, and walk the Definition of Done with evidence.

## Read first

- `jest.config.js`
- `package.json` (`scripts` only)
- `docs/implementation-plan.md` (sections 8.2 and 12 only)
- `tests/` directory listing (names only)

Do **not** read source files or work packages. This package changes configuration and adds at most a handful of tests.

## Targets

| Layer | Path | Target |
|---|---|---:|
| Domain | `src/domain/` | 95% |
| Application | `src/application/` | 90% |
| Infrastructure | `src/infrastructure/` | 85% |
| Presentation | `src/presentation/` | 80% |
| Overall | all collected files | 85% |

All four metrics (statements, branches, functions, lines) must meet the target.

## Step 1 — Measure per layer

```bash
npx jest --coverage --coverageReporters=json-summary --coverageReporters=text-summary
```

The global number is not enough. Aggregate the JSON per layer with a small Node script. Create `scripts/coverage-by-layer.mjs`:

```js
import { readFileSync } from 'node:fs';

const summary = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8'));
const layers = {
  domain: 'src/domain/',
  application: 'src/application/',
  infrastructure: 'src/infrastructure/',
  presentation: 'src/presentation/',
};

for (const [name, prefix] of Object.entries(layers)) {
  const totals = {
    statements: [0, 0],
    branches: [0, 0],
    functions: [0, 0],
    lines: [0, 0],
  };

  for (const [file, data] of Object.entries(summary)) {
    if (file === 'total' || !file.replace(/\\/g, '/').includes(`/${prefix}`)) {
      continue;
    }
    for (const key of Object.keys(totals)) {
      totals[key][0] += data[key].covered;
      totals[key][1] += data[key].total;
    }
  }

  const pct = (key) => (totals[key][1] === 0 ? 100 : (totals[key][0] / totals[key][1]) * 100);
  console.log(
    name,
    Object.fromEntries(Object.keys(totals).map((key) => [key, Number(pct(key).toFixed(1))])),
  );
}
```

Run:

```bash
node scripts/coverage-by-layer.mjs
```

Record the four rows in your response. Do not compare against old numbers from the docs; use this run.

## Step 2 — Close real gaps (TDD, no padding)

If a layer is below target:

1. Run `npx jest --coverage --collectCoverageFrom='src/<layer>/**/*.{ts,tsx}' --coverageReporters=text` and find the uncovered lines.
2. Pick **one** uncovered behavior, not a line.
3. Write a failing test for that behavior in the layer's existing test folder:
   - domain -> `tests/unit/domain/`
   - application -> `tests/unit/application/`
   - infrastructure -> `tests/integration/infrastructure/`
   - presentation -> `tests/unit/presentation/` or `tests/components/`
4. Confirm it fails for the right reason, implement the minimum, rerun until green.
5. Repeat, at most three tests per layer in this package.

Never do any of these:

- Add a test that only executes a function without asserting behavior.
- Add `/* istanbul ignore */` to production code.
- Delete or exclude source files from `collectCoverageFrom` to raise the percentage.
- Lower a documented target.

If a layer is far below target (more than 10 points), stop and report it instead of writing dozens of tests. That signals a missing work package, not a coverage gap.

## Step 3 — Lock the thresholds

Replace the `coverageThreshold` block in `jest.config.js`:

```js
coverageThreshold: {
  global: {
    branches: 85,
    functions: 85,
    lines: 85,
    statements: 85,
  },
  './src/domain/': {
    branches: 95,
    functions: 95,
    lines: 95,
    statements: 95,
  },
  './src/application/': {
    branches: 90,
    functions: 90,
    lines: 90,
    statements: 90,
  },
  './src/infrastructure/': {
    branches: 85,
    functions: 85,
    lines: 85,
    statements: 85,
  },
  './src/presentation/': {
    branches: 80,
    functions: 80,
    lines: 80,
    statements: 80,
  },
},
```

Use directory keys with a **trailing slash**. Jest treats a trailing-slash key as a directory group and combines every file under it. Do **not** use globs such as `./src/domain/**`: Jest checks glob groups file by file, so one small file would fail the layer.

Keep the existing `collectCoverageFrom` and `coverageDirectory`.

### Verify the gate actually fails

1. Temporarily raise one presentation number to `99`.
2. Run `npm run test:coverage`.
3. Confirm it exits non-zero and names the presentation threshold.
4. Revert the number and rerun; confirm green.

Do this once. A threshold that has never failed is not proven to work.

## Step 4 — Definition of Done walk

Check each item in `docs/implementation-plan.md` section 12 and write the evidence next to it:

| DoD item | Evidence to record |
|---|---|
| Requirements documented | `docs/game-rules.md`, `docs/level-format.md`, `docs/phase-8/*.md` |
| Tests written before implementation | Phase 8 work packages followed the red-green loop |
| Tests pass | `npm test` output (test and suite counts) |
| `npx tsc --noEmit` succeeds | command output |
| `npx expo lint` reports no errors | command output |
| `npx expo-doctor` is clean | command output |
| SOLID and dependency direction respected | `tests/integration/architecture/*.test.ts` green |
| Domain and UI separated | same architecture tests |
| Existing tests still pass | full `npm test` run |
| Tested on the physical iPhone | WP 8 device checklist |
| Documentation updated | WP 8 documentation steps |

The physical-device row stays unchecked until WP 8.

## Step 5 — Update the plan

In `docs/implementation-plan.md`, check only this Phase 8 task:

```text
- [x] Finalize coverage thresholds.
```

Do not check the other Phase 8 tasks yet. They belong to WP 8.

## Do not

- Do not change `src/domain/**` behavior to improve coverage.
- Do not add a coverage badge or a CI config. There is no CI in this MVP.
- Do not set thresholds above the documented targets to force more tests.
- Do not set thresholds below the targets because a layer is close. Fix the gap or report it.

## Done when

```bash
npm test
npm run test:coverage
npm run typecheck
npm run lint
```

All pass, the per-layer table is recorded, the threshold failure was proven once, and the DoD evidence table is filled in except the device row.
