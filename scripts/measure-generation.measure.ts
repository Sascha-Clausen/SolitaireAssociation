/**
 * Measures the generator over many seeds. Run it with `npm run measure:generation`, never directly:
 * `scripts/measure-generation.mjs` passes the options in environment variables and prints the report.
 *
 * Seeds follow the sweep (`docs/generation.md` §6): for base seed s, seeds s..s+49 are tried in order
 * and the first accepted one counts. Every construction attempt is recorded through `onAttempt`, so
 * rejected attempts are visible, not just the levels that survived them. The words come from the
 * default word bank (ADR-0059). A Custom run uses the starting settings, and its time to a level is
 * the number to set against the 1 s limit.
 */
import { writeFileSync } from 'node:fs';

import { customConfig, DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import {
  DIFFICULTIES,
  DIFFICULTY_CONFIG,
  type DifficultyConfig,
} from '@/domain/generation/difficulty-config';
import { GENERATED_MODES, type GeneratedMode } from '@/domain/generation/generated-level-id';
import { generateLevel, type AttemptReport, type Knob } from '@/domain/generation/generate-level';
import type { WordBank } from '@/domain/generation/word-bank';
import germanHugeWordBank from '@/infrastructure/data/word-bank-de-huge.json';
import germanWordRatings from '@/infrastructure/data/word-ratings-de.json';
import { JsonWordBankRepository } from '@/infrastructure/repositories/json-word-bank-repository';

const SEEDS_PER_BASE_SEED = 50;
const WARM_UP_SEEDS = 20;

type Stats = {
  readonly mean: number;
  readonly min: number;
  readonly p10: number;
  readonly median: number;
  readonly p90: number;
  readonly max: number;
};

export type DifficultyReport = {
  readonly difficulty: GeneratedMode;
  readonly baseSeeds: number;
  readonly missingBaseSeeds: readonly number[];
  /** Base seeds whose first seed failed, so a later seed was used. */
  readonly baseSeedsNeedingRetry: number;
  readonly attempts: number;
  readonly rejectedAttempts: number;
  /** Share of seeds whose first construction attempt was rejected. */
  readonly firstAttemptRejectedShare: number;
  readonly rejectedByKnob: Readonly<Partial<Record<Knob, number>>>;
  readonly mixing: {
    readonly target: number;
    readonly band: readonly [number, number];
    /** Accepted levels only. */
    readonly accepted: Stats;
    /** Every seed's first attempt, accepted or not: what the construction makes before the band filters it. */
    readonly firstAttempts: Stats;
  };
  readonly recycles: Readonly<Record<string, number>>;
  readonly slack: { readonly target: number; readonly accepted: Stats };
  readonly solutionLength: Stats;
  readonly draws: Stats;
  readonly maxExtraMoves: number;
  /** Milliseconds per accepted `generateLevel` call, after a warm-up. */
  readonly generationMs: Stats;
  /** Milliseconds from the first seed of a base seed to its accepted level, rejected seeds included. */
  readonly timeToLevelMs: Stats;
};

/** The config a mode is measured with: the preset, or the Custom starting settings. */
function configOf(mode: GeneratedMode): DifficultyConfig {
  return mode === 'custom' ? customConfig(DEFAULT_CUSTOM_SETTINGS) : DIFFICULTY_CONFIG[mode];
}

function stats(values: readonly number[]): Stats {
  if (values.length === 0) {
    return { mean: NaN, min: NaN, p10: NaN, median: NaN, p90: NaN, max: NaN };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const at = (share: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))];
  return {
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    min: sorted[0],
    p10: at(0.1),
    median: at(0.5),
    p90: at(0.9),
    max: sorted[sorted.length - 1],
  };
}

function measure(difficulty: GeneratedMode, baseSeeds: number, bank: WordBank): DifficultyReport {
  const config = configOf(difficulty);
  for (let seed = 1; seed <= WARM_UP_SEEDS; seed += 1) {
    generateLevel(seed, difficulty, bank, { config });
  }

  const missing: number[] = [];
  let needingRetry = 0;
  let attempts = 0;
  let rejected = 0;
  let seedsTried = 0;
  let firstRejected = 0;
  const rejectedByKnob: Partial<Record<Knob, number>> = {};
  const firstAttemptMixing: number[] = [];
  const mixing: number[] = [];
  const slack: number[] = [];
  const solutionLength: number[] = [];
  const draws: number[] = [];
  const recycles: Record<string, number> = {};
  const generationMs: number[] = [];
  const timeToLevelMs: number[] = [];
  let maxExtraMoves = 0;

  for (let baseSeed = 1; baseSeed <= baseSeeds; baseSeed += 1) {
    let accepted = false;
    let spentMs = 0;
    for (let offset = 0; offset < SEEDS_PER_BASE_SEED && !accepted; offset += 1) {
      const reports: AttemptReport[] = [];
      const started = performance.now();
      const result = generateLevel((baseSeed + offset) >>> 0, difficulty, bank, {
        config,
        onAttempt: (report) => reports.push(report),
      });
      const elapsed = performance.now() - started;
      spentMs += elapsed;

      seedsTried += 1;
      attempts += reports.length;
      if (reports.length > 0) {
        firstAttemptMixing.push(reports[0].measurements.mixing);
        if (reports[0].missed.length > 0) {
          firstRejected += 1;
        }
      }
      for (const report of reports) {
        if (report.missed.length > 0) {
          rejected += 1;
          for (const knob of report.missed) {
            rejectedByKnob[knob] = (rejectedByKnob[knob] ?? 0) + 1;
          }
        }
      }

      if (result.ok) {
        accepted = true;
        if (offset > 0) {
          needingRetry += 1;
        }
        const measured = reports[reports.length - 1].measurements;
        mixing.push(measured.mixing);
        slack.push(result.level.moves / measured.solutionLength - 1);
        solutionLength.push(measured.solutionLength);
        draws.push(measured.draws);
        recycles[String(measured.recycles)] = (recycles[String(measured.recycles)] ?? 0) + 1;
        maxExtraMoves = Math.max(maxExtraMoves, measured.extraMoves);
        generationMs.push(elapsed);
        timeToLevelMs.push(spentMs);
      }
    }
    if (!accepted) {
      missing.push(baseSeed);
    }
  }

  return {
    difficulty,
    baseSeeds,
    missingBaseSeeds: missing,
    baseSeedsNeedingRetry: needingRetry,
    attempts,
    rejectedAttempts: rejected,
    firstAttemptRejectedShare: seedsTried === 0 ? 0 : firstRejected / seedsTried,
    rejectedByKnob,
    mixing: {
      target: config.mixing,
      band: [config.mixing - config.mixingTolerance, config.mixing + config.mixingTolerance],
      accepted: stats(mixing),
      firstAttempts: stats(firstAttemptMixing),
    },
    recycles,
    slack: { target: config.slack, accepted: stats(slack) },
    solutionLength: stats(solutionLength),
    draws: stats(draws),
    maxExtraMoves,
    generationMs: stats(generationMs),
    timeToLevelMs: stats(timeToLevelMs),
  };
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const ms = (value: number) => `${value.toFixed(1)} ms`;
const spread = (s: Stats, format: (value: number) => string) =>
  `${format(s.mean)} (p10 ${format(s.p10)}, p90 ${format(s.p90)}, max ${format(s.max)})`;

function format(report: DifficultyReport): string {
  const knobs = Object.entries(report.rejectedByKnob)
    .map(([knob, count]) => `${knob} ${count}`)
    .join(', ');
  const recycles = Object.entries(report.recycles)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([count, levels]) => `${count}: ${levels}`)
    .join(', ');
  const [low, high] = report.mixing.band;
  return [
    `## ${report.difficulty} (${report.baseSeeds} base seeds)`,
    '',
    `- Base seeds without a level: ${report.missingBaseSeeds.length}${report.missingBaseSeeds.length > 0 ? ` (${report.missingBaseSeeds.slice(0, 10).join(', ')})` : ''}`,
    `- Base seeds needing a later seed: ${report.baseSeedsNeedingRetry}`,
    `- Attempts: ${report.attempts}, rejected ${report.rejectedAttempts}${knobs ? ` (${knobs})` : ''}; first attempt rejected on ${percent(report.firstAttemptRejectedShare)} of seeds`,
    `- Mixing, accepted levels: ${spread(report.mixing.accepted, percent)}; target ${percent(report.mixing.target)}, band ${percent(low)}–${percent(high)}`,
    `- Mixing, first attempts before the band: ${spread(report.mixing.firstAttempts, percent)}`,
    `- Recycles (count: levels): ${recycles}`,
    `- Slack: ${spread(report.slack.accepted, percent)}; target ${percent(report.slack.target)}`,
    `- Solution length: ${spread(report.solutionLength, (value) => value.toFixed(1))}; draws ${report.draws.mean.toFixed(1)}; max extra moves ${report.maxExtraMoves}`,
    `- Generation time: ${spread(report.generationMs, ms)}`,
    `- Time to a level, rejected seeds included: ${spread(report.timeToLevelMs, ms)}`,
  ].join('\n');
}

test('measure the generator', async () => {
  const baseSeeds = Number(process.env.MEASURE_SEEDS ?? '500');
  const requested = (process.env.MEASURE_DIFFICULTIES ?? '').split(',').filter(Boolean);
  // The default report is the three presets; Custom is measured when asked for by name.
  const modes: readonly GeneratedMode[] =
    requested.length === 0
      ? DIFFICULTIES
      : GENERATED_MODES.filter((mode) => requested.includes(mode));
  const bank = await new JsonWordBankRepository(germanHugeWordBank, germanWordRatings).load();

  const reports = modes.map((mode) => measure(mode, baseSeeds, bank));

  const out = process.env.MEASURE_OUT;
  if (out) {
    writeFileSync(
      out,
      JSON.stringify({ text: reports.map(format).join('\n\n'), reports }, null, 2),
    );
  }
  expect(reports.length).toBeGreaterThan(0);
}, 3_600_000);
