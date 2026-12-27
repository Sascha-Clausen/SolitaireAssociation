/**
 * Measures solver-based level selection (`docs/generation.md` §4). Run it with
 * `npm run measure:selection`, never directly: `scripts/measure-selection.mjs` passes the options
 * in environment variables and prints the report.
 *
 * Each request mirrors the app: request r draws seeds r × 1000 + 1, + 2, … and keeps the first
 * levels they make, up to the mode's candidate limit (at most 50 seeds), solves each with
 * `BRANCH_LIMIT` branches and picks the most interesting. The words come from the default word bank
 * (ADR-0059). A Custom request uses the starting settings and the `CUSTOM_TIME_LIMIT_MS` clock, as
 * `createCustomGame` does.
 */
import { writeFileSync } from 'node:fs';

import { customConfig, DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import { DIFFICULTIES } from '@/domain/generation/difficulty-config';
import { GENERATED_MODES, type GeneratedMode } from '@/domain/generation/generated-level-id';
import { generateLevel, measureLevel } from '@/domain/generation/generate-level';
import {
  scoreCandidate,
  selectMostInterestingLevel,
  type CandidateScore,
} from '@/domain/generation/level-selection';
import {
  BRANCH_LIMIT,
  CANDIDATE_LIMIT,
  CUSTOM_TIME_LIMIT_MS,
  SEEDS_PER_REQUEST,
  MODE_SELECTION,
} from '@/domain/generation/selection-config';
import { solveLevel, type SolverOutcome, type SolverResult } from '@/domain/generation/solver';
import type { WordBank } from '@/domain/generation/word-bank';
import germanHugeWordBank from '@/infrastructure/data/word-bank-de-huge.json';
import germanWordRatings from '@/infrastructure/data/word-ratings-de.json';
import { JsonWordBankRepository } from '@/infrastructure/repositories/json-word-bank-repository';

type Stats = { readonly mean: number; readonly p90: number; readonly max: number };

type Candidate = {
  readonly seed: number;
  readonly lowerBound: number;
  readonly solver: SolverResult;
};

export type SelectionReport = {
  readonly mode: GeneratedMode;
  readonly requests: number;
  readonly candidatesPerRequest: Stats;
  /** Share of candidates with at least one solved branch. */
  readonly solvedCandidateShare: number;
  readonly branchOutcomes: Readonly<Record<SolverOutcome, number>>;
  readonly first: {
    readonly relativeMoves: Stats;
    readonly deadEnds: Stats;
    readonly solvedShare: number;
  };
  readonly winner: {
    readonly relativeMoves: Stats;
    readonly deadEnds: Stats;
    readonly solvedShare: number;
  };
  /** Share of requests whose winner is not the first candidate. */
  readonly winnerChangedShare: number;
  /** Milliseconds per request: generation and solving of every candidate. */
  readonly requestMs: Stats;
  /** Custom only: requests that reached the time limit before `CANDIDATE_LIMIT` candidates. */
  readonly timeLimitHits: number;
};

function stats(values: readonly number[]): Stats {
  if (values.length === 0) {
    return { mean: NaN, p90: NaN, max: NaN };
  }
  const sorted = [...values].sort((a, b) => a - b);
  return {
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    p90: sorted[Math.min(sorted.length - 1, Math.floor(0.9 * sorted.length))],
    max: sorted[sorted.length - 1],
  };
}

/** One request as the app makes it. */
function request(mode: GeneratedMode, index: number, bank: WordBank) {
  const config = mode === 'custom' ? customConfig(DEFAULT_CUSTOM_SETTINGS) : undefined;
  const started = performance.now();
  const timeIsUp = () => mode === 'custom' && performance.now() - started >= CUSTOM_TIME_LIMIT_MS;
  const { maxCandidates, unsolvedRank } = MODE_SELECTION[mode];
  const limit = Math.min(CANDIDATE_LIMIT, maxCandidates);
  const candidates: Candidate[] = [];
  let hitLimit = false;
  for (let draw = 1; draw <= SEEDS_PER_REQUEST || mode === 'custom'; draw += 1) {
    const seed = (index * 1000 + draw) >>> 0;
    const generated = generateLevel(seed, mode, bank, { config });
    if (generated.ok) {
      candidates.push({
        seed,
        lowerBound: measureLevel(generated.level, generated.solution).lowerBound,
        solver: solveLevel(generated.level, {
          seed,
          maxBranches: BRANCH_LIMIT,
          shouldStop: timeIsUp,
        }),
      });
    }
    if (candidates.length >= limit) {
      break;
    }
    if (timeIsUp()) {
      hitLimit = true;
      break;
    }
  }
  const ms = performance.now() - started;
  const ranked =
    candidates.length === 0 ? null : selectMostInterestingLevel(candidates, { unsolvedRank });
  return { candidates, ranked, ms, hitLimit };
}

function measure(mode: GeneratedMode, requests: number, bank: WordBank): SelectionReport {
  request(mode, 0, bank); // warm-up
  const outcomes: Record<SolverOutcome, number> = { SOLVED: 0, DEAD_END: 0, OUT_OF_MOVES: 0 };
  const firsts: CandidateScore[] = [];
  const winners: CandidateScore[] = [];
  const counts: number[] = [];
  const times: number[] = [];
  let solvedCandidates = 0;
  let allCandidates = 0;
  let changed = 0;
  let hits = 0;

  for (let index = 1; index <= requests; index += 1) {
    const { candidates, ranked, ms, hitLimit } = request(mode, index, bank);
    times.push(ms);
    counts.push(candidates.length);
    hits += hitLimit ? 1 : 0;
    if (ranked === null) {
      continue;
    }
    for (const candidate of candidates) {
      allCandidates += 1;
      solvedCandidates += candidate.solver.solvedCount > 0 ? 1 : 0;
      for (const branch of candidate.solver.branches) {
        outcomes[branch.outcome] += 1;
      }
    }
    firsts.push(scoreCandidate(candidates[0]));
    winners.push(scoreCandidate(ranked.best));
    changed += ranked.best === candidates[0] ? 0 : 1;
  }

  const summary = (scores: readonly CandidateScore[]) => ({
    relativeMoves: stats(
      scores.flatMap((score) => (score.relativeMoves === null ? [] : [score.relativeMoves])),
    ),
    deadEnds: stats(scores.map((score) => score.deadEnds)),
    solvedShare: scores.filter((score) => score.solved).length / Math.max(1, scores.length),
  });

  return {
    mode,
    requests,
    candidatesPerRequest: stats(counts),
    solvedCandidateShare: solvedCandidates / Math.max(1, allCandidates),
    branchOutcomes: outcomes,
    first: summary(firsts),
    winner: summary(winners),
    winnerChangedShare: changed / Math.max(1, firsts.length),
    requestMs: stats(times),
    timeLimitHits: hits,
  };
}

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
const spread = (value: Stats, digits = 2) =>
  `mean ${value.mean.toFixed(digits)}, p90 ${value.p90.toFixed(digits)}, max ${value.max.toFixed(digits)}`;

function format(report: SelectionReport): string {
  const { SOLVED, DEAD_END, OUT_OF_MOVES } = report.branchOutcomes;
  const branches = Math.max(1, SOLVED + DEAD_END + OUT_OF_MOVES);
  const lines = [
    `## ${report.mode} (${report.requests} requests, ${Math.min(CANDIDATE_LIMIT, MODE_SELECTION[report.mode].maxCandidates)} candidates, ${BRANCH_LIMIT} branches, unsolved ${MODE_SELECTION[report.mode].unsolvedRank})`,
    `- Candidates per request: ${spread(report.candidatesPerRequest, 1)}`,
    `- Candidates with a solved branch: ${percent(report.solvedCandidateShare)}`,
    `- Branch outcomes: solved ${percent(SOLVED / branches)}, dead end ${percent(DEAD_END / branches)}, out of moves ${percent(OUT_OF_MOVES / branches)}`,
    `- First candidate: solved ${percent(report.first.solvedShare)}; relative moves ${spread(report.first.relativeMoves, 3)}; dead ends ${spread(report.first.deadEnds, 1)}`,
    `- Winner: solved ${percent(report.winner.solvedShare)}; relative moves ${spread(report.winner.relativeMoves, 3)}; dead ends ${spread(report.winner.deadEnds, 1)}`,
    `- Winner differs from the first candidate: ${percent(report.winnerChangedShare)}`,
    `- Request time in Node (ms): ${spread(report.requestMs, 1)}`,
  ];
  if (report.mode === 'custom') {
    lines.push(
      `- Requests that reached the ${CUSTOM_TIME_LIMIT_MS} ms limit: ${report.timeLimitHits}`,
    );
  }
  return lines.join('\n');
}

test('measure level selection', async () => {
  const requests = Number(process.env.MEASURE_REQUESTS ?? '50');
  const requested = (process.env.MEASURE_DIFFICULTIES ?? '').split(',').filter(Boolean);
  const modes: readonly GeneratedMode[] =
    requested.length === 0
      ? DIFFICULTIES
      : GENERATED_MODES.filter((mode) => requested.includes(mode));
  const bank = await new JsonWordBankRepository(germanHugeWordBank, germanWordRatings).load();

  const reports = modes.map((mode) => measure(mode, requests, bank));

  const out = process.env.MEASURE_OUT;
  if (out) {
    writeFileSync(
      out,
      JSON.stringify({ text: reports.map(format).join('\n\n'), reports }, null, 2),
    );
  }
  expect(reports.length).toBeGreaterThan(0);
}, 3_600_000);
