/**
 * Reports which card words and category names display broken on an Android phone. Run it with
 * `npm run report:card-labels`, never directly: `scripts/report-card-labels.mjs` passes the
 * options in environment variables and prints the report. It only reports; it never fails.
 *
 * The app fits a label with `fitCardLabel`, which estimates widths from its own letter table
 * (`docs/ui.md` §7). This report redraws each fitted label the way Android does, from Roboto's
 * real widths and kerning (`scripts/roboto-metrics.json`), at the phone's font scale:
 *
 * - The label wraps at spaces and at the fitter's own line breaks (`\n`). A hyphen is not a break
 *   opportunity: Android drew `Flip-Flo` over `ps` for `Flip-Flops`, so a hyphen without a planned
 *   `\n` is part of its word. A piece wider than the line breaks inside the word: **broken**.
 * - More lines than the Text allows (3 on a word card, 2 on a category card) make Android shrink
 *   the text 1 point at a time, down to `minimumFontScale` of the drawn size. If it still needs
 *   more lines, the end is cut off: **broken**. If it fits, it is **smaller than planned**.
 *
 * Height, the CATEGORY kicker and the word-count pill are not checked.
 */
import { writeFileSync } from 'node:fs';

import { DIFFICULTIES, DIFFICULTY_CONFIG } from '@/domain/generation/difficulty-config';
import germanBank from '@/infrastructure/data/word-bank-de.json';
import englishBank from '@/infrastructure/data/word-bank.json';
import {
  CARD_LABEL_MIN_SCALE,
  CATEGORY_LABEL_MAX_LINES,
  fitCardLabel,
  WORD_LABEL_MAX_LINES,
} from '@/presentation/layout/card-label';
import {
  calculateCardWidth,
  categoryCardFontSize,
  SELECTED_CARD_BORDER,
  wordCardFontSize,
} from '@/presentation/layout/card-layout';

import metrics from './roboto-metrics.json';

/** The card views' padding and unselected border, each side (`word-card-view.tsx`). */
const LABEL_PADDING = 4;
const UNSELECTED_BORDER = 1;
/** Android's shrink step for `adjustsFontSizeToFit`, in points. */
const SHRINK_STEP = 1;
/**
 * A line that fills more than this share of its width is reported as tight: Roboto versions and
 * Android's text renderer differ by a point or two percent, so it may break on some phones.
 */
const TIGHT_SHARE = 0.97;
/** The font scales summarised: Android's Default, Large and Largest font size. */
const SUMMARY_FONT_SCALES = [1, 1.15, 1.3] as const;

type Kind = 'word' | 'category';
type Face = { readonly advances: Record<string, number>; readonly kerning: Record<string, number> };

const CARD = {
  word: {
    face: metrics.semiBold as Face,
    maxLines: WORD_LABEL_MAX_LINES,
    baseSize: wordCardFontSize,
  },
  category: {
    face: metrics.bold as Face,
    maxLines: CATEGORY_LABEL_MAX_LINES,
    baseSize: categoryCardFontSize,
  },
} as const;

type Range = { readonly from: number; readonly to: number };
type Options = {
  readonly phones: Range;
  readonly columns: readonly number[];
  readonly fontScale: number;
  readonly out: string;
};

function parseRange(value: string | undefined, fallback: Range): Range {
  const match = /^(\d+)(?:-(\d+))?$/.exec(value ?? '');
  if (!match) return fallback;
  const from = Number(match[1]);
  return { from, to: match[2] === undefined ? from : Number(match[2]) };
}

function readOptions(): Options {
  const difficultyColumns = [...new Set(DIFFICULTIES.map((d) => DIFFICULTY_CONFIG[d].columns))];
  const columnRange = process.env.REPORT_COLUMNS
    ? parseRange(process.env.REPORT_COLUMNS, { from: 4, to: 6 })
    : undefined;
  return {
    phones: parseRange(process.env.REPORT_PHONES, { from: 360, to: 480 }),
    columns: columnRange
      ? Array.from(
          { length: columnRange.to - columnRange.from + 1 },
          (_, i) => columnRange.from + i,
        )
      : difficultyColumns.sort((a, b) => a - b),
    fontScale: Number(process.env.REPORT_FONT_SCALE ?? '1') || 1,
    out: process.env.REPORT_OUT ?? 'card-label-report.json',
  };
}

/**
 * The metrics table has no umlauts. Roboto draws an umlaut on its base letter's advance, so the
 * report measures it, and kerns it, as that letter.
 */
const UMLAUT_BASE: Readonly<Record<string, string>> = {
  Ä: 'A',
  Ö: 'O',
  Ü: 'U',
  ä: 'a',
  ö: 'o',
  ü: 'u',
};

/** The width of `text` in points at `size`, with Roboto's pair kerning. */
function robotoWidth(face: Face, text: string, size: number): number {
  let em = 0;
  let previous = '';
  for (const drawn of text) {
    const character = UMLAUT_BASE[drawn] ?? drawn;
    em += face.advances[character] ?? 1;
    em += face.kerning[previous + character] ?? 0;
    previous = character;
  }
  return em * size;
}

type Layout = { readonly lines: readonly string[]; readonly brokenWord?: string };

/**
 * Wraps `text` into lines of `width` points, as Android does: at spaces and at newlines, never
 * after a hyphen. A piece wider than a line breaks between letters.
 */
function wrap(face: Face, text: string, size: number, width: number): Layout {
  const lines: string[] = [];
  let brokenWord: string | undefined;
  for (const hardLine of text.split('\n')) {
    let line = '';
    // Pieces keep their trailing space, so a line can end there.
    for (const piece of hardLine.match(/[^ ]* ?/g)?.filter(Boolean) ?? []) {
      const candidate = line + piece;
      if (robotoWidth(face, candidate.trimEnd(), size) <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line.trimEnd());
      line = '';
      let rest = piece;
      while (robotoWidth(face, rest.trimEnd(), size) > width) {
        brokenWord ??= piece.trim();
        let cut = 1;
        while (cut < rest.length && robotoWidth(face, rest.slice(0, cut + 1), size) <= width) cut++;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line.trimEnd());
  }
  return { lines, brokenWord };
}

type Problem =
  | { readonly type: 'cut'; readonly lines: readonly string[]; readonly allowed: number }
  | { readonly type: 'mid-word'; readonly word: string; readonly lines: readonly string[] }
  | { readonly type: 'smaller'; readonly size: number; readonly planned: number }
  | { readonly type: 'tight'; readonly line: string; readonly share: number };

/** How Android draws `label` on a card `cardWidth` wide, or undefined when it looks as planned. */
function check(
  label: string,
  kind: Kind,
  cardWidth: number,
  selected: boolean,
  fontScale: number,
): Problem | undefined {
  const card = CARD[kind];
  const fitted = fitCardLabel(label, cardWidth, card.baseSize(cardWidth), undefined, card.maxLines);
  const border = selected ? SELECTED_CARD_BORDER : UNSELECTED_BORDER;
  const width = cardWidth - 2 * (border + LABEL_PADDING);
  const planned = fitted.fontSize * fontScale;
  const smallest = Math.max(planned * CARD_LABEL_MIN_SCALE, 4);
  let size = planned;
  let layout = wrap(card.face, fitted.text, size, width);
  while (layout.lines.length > card.maxLines && size - SHRINK_STEP >= smallest) {
    size -= SHRINK_STEP;
    layout = wrap(card.face, fitted.text, size, width);
  }
  if (layout.lines.length > card.maxLines) {
    return { type: 'cut', lines: layout.lines, allowed: card.maxLines };
  }
  if (layout.brokenWord) return { type: 'mid-word', word: layout.brokenWord, lines: layout.lines };
  if (size < planned) return { type: 'smaller', size, planned };
  const widest = layout.lines
    .map((line) => ({ line, share: robotoWidth(card.face, line, size) / width }))
    .reduce((a, b) => (b.share > a.share ? b : a));
  if (widest.share > TIGHT_SHARE) return { type: 'tight', ...widest };
  return undefined;
}

type Condition = { readonly columns: number; readonly phone: number; readonly selected: boolean };
type Finding = {
  readonly label: string;
  readonly kind: Kind;
  readonly problem: string;
  readonly severity: 'broken' | 'smaller' | 'tight';
  /** The fullest line, as a share of its width (tight findings). */
  fullest: number;
  readonly conditions: Condition[];
};

function describe(problem: Problem): string {
  const shown = (lines: readonly string[]) => lines.map((line) => `"${line}"`).join(' / ');
  switch (problem.type) {
    case 'cut':
      return `cut off: needs ${problem.lines.length} lines (${shown(problem.lines)}), the card allows ${problem.allowed}`;
    case 'mid-word':
      return `breaks inside "${problem.word}": ${shown(problem.lines)}`;
    case 'smaller':
      return `Android shrinks it below the planned size`;
    case 'tight':
      return `"${problem.line}" nearly fills its line`;
  }
}

function severityOf(problem: Problem): Finding['severity'] {
  if (problem.type === 'smaller' || problem.type === 'tight') return problem.type;
  return 'broken';
}

/** Every word and category name of both banks, each label once. */
function labels(): { readonly label: string; readonly kind: Kind }[] {
  const all = [englishBank, germanBank].flatMap((bank) =>
    bank.categories.flatMap((category) => [
      { label: category.name, kind: 'category' as const },
      ...category.words.map((word) => ({ label: word, kind: 'word' as const })),
    ]),
  );
  return [...new Map(all.map((entry) => [`${entry.kind}|${entry.label}`, entry])).values()];
}

function findProblems(options: Options, fontScale: number): Finding[] {
  const findings = new Map<string, Finding>();
  for (const { label, kind } of labels()) {
    for (const columns of options.columns) {
      for (let phone = options.phones.from; phone <= options.phones.to; phone++) {
        const cardWidth = calculateCardWidth(phone, columns);
        for (const selected of [false, true]) {
          const problem = check(label, kind, cardWidth, selected, fontScale);
          if (!problem) continue;
          const text = describe(problem);
          const key = `${kind}|${label}|${text}`;
          const finding = findings.get(key) ?? {
            label,
            kind,
            problem: text,
            severity: severityOf(problem),
            fullest: 0,
            conditions: [],
          };
          finding.conditions.push({ columns, phone, selected });
          if (problem.type === 'tight') finding.fullest = Math.max(finding.fullest, problem.share);
          findings.set(key, finding);
        }
      }
    }
  }
  return [...findings.values()];
}

/** "6 columns: 360–365 pt (selected only)", one part per column count. */
function where(conditions: readonly Condition[]): string {
  const parts: string[] = [];
  for (const columns of [...new Set(conditions.map((c) => c.columns))].sort((a, b) => a - b)) {
    const here = conditions.filter((c) => c.columns === columns);
    const phones = [...new Set(here.map((c) => c.phone))].sort((a, b) => a - b);
    const ranges: string[] = [];
    let start = phones[0];
    for (let i = 1; i <= phones.length; i++) {
      if (phones[i] !== phones[i - 1] + 1) {
        ranges.push(start === phones[i - 1] ? `${start}` : `${start}–${phones[i - 1]}`);
        start = phones[i];
      }
    }
    const states = new Set(here.map((c) => c.selected));
    const state =
      states.size === 2 ? '' : states.has(true) ? ' (selected only)' : ' (unselected only)';
    parts.push(`${columns} columns: ${ranges.join(', ')} pt${state}`);
  }
  return parts.join('; ');
}

function report(options: Options): { readonly text: string; readonly findings: Finding[] } {
  const all = labels();
  const findings = findProblems(options, options.fontScale);
  const broken = findings.filter((f) => f.severity === 'broken');
  const smaller = findings.filter((f) => f.severity === 'smaller');
  const tight = findings.filter((f) => f.severity === 'tight');
  const count = (list: readonly Finding[]) => new Set(list.map((f) => `${f.kind}|${f.label}`)).size;
  const percent = (scale: number) => `${Math.round(scale * 100)}%`;

  const lines = [
    'Card label report: how Android draws the fitted card words and category names',
    `Phones ${options.phones.from}–${options.phones.to} pt wide, ${options.columns.join(', ')} columns, selected and unselected cards, ${all.length} bank labels.`,
    'Widths: Roboto SemiBold (words) and Bold (category names) with kerning. Height is not checked.',
    '',
    'Labels broken, by font size setting:',
    ...SUMMARY_FONT_SCALES.map((scale) => {
      const atScale = findProblems(options, scale).filter((f) => f.severity === 'broken');
      return `  ${percent(scale).padStart(4)}: ${count(atScale)} of ${all.length}`;
    }),
    '',
    `Details at font size ${percent(options.fontScale)}:`,
    '',
    `Broken (${count(broken)} labels):`,
    ...(broken.length === 0 ? ['  none'] : []),
    ...broken.flatMap((f) => [
      `  ${f.label} (${f.kind}) — ${f.problem}`,
      `      ${where(f.conditions)}`,
    ]),
    '',
    `Smaller than planned, not broken (${count(smaller)} labels):`,
    ...(smaller.length === 0 ? ['  none'] : []),
    ...smaller.map((f) => `  ${f.label} (${f.kind}) — ${where(f.conditions)}`),
    '',
    `Tight, may break on some phones (${count(tight)} labels, a line over ${Math.round(TIGHT_SHARE * 100)}% full):`,
    ...(tight.length === 0 ? ['  none'] : []),
    ...tight.flatMap((f) => [
      `  ${f.label} (${f.kind}) — ${f.problem}, up to ${(f.fullest * 100).toFixed(1)}%`,
      `      ${where(f.conditions)}`,
    ]),
  ];
  return { text: lines.join('\n'), findings };
}

it('reports how Android draws the card labels', () => {
  const options = readOptions();
  const result = report(options);
  writeFileSync(options.out, JSON.stringify(result, null, 2));
});
