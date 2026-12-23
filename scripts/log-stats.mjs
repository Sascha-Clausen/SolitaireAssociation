#!/usr/bin/env node
/**
 * Summarises Claude Code session logs, one row per JSONL file, oldest file first (by mtime).
 *
 *   npm run log-stats -- [path …] [--prompts] [--json FILE]
 *
 * A path is a .jsonl file or a folder searched recursively; the default is `logs`. Both formats
 * are read: local transcripts (`~/.claude/projects/…/*.jsonl`, one record per line with a `type`)
 * and cloud session event exports (one `{ created_at, <kind>: { … } }` record per line).
 *
 * Context = input + cache-read + cache-write tokens of one API call. Cost comes from the logs'
 * own cumulative cost records (`cost-state` locally, `result.total_cost_usd` in the cloud); a
 * file without one shows "–". Subagents whose transcripts live in other files are not counted.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('Usage: npm run log-stats -- [path …] [--prompts] [--json FILE]');
  process.exit(0);
}
const jsonIndex = args.indexOf('--json');
const jsonOut = jsonIndex === -1 ? undefined : args[jsonIndex + 1];
if (jsonIndex !== -1 && !jsonOut) {
  console.error('--json needs a file name.');
  process.exit(2);
}
const showPrompts = args.includes('--prompts');
const paths = args.filter(
  (a, i) => !a.startsWith('--') && (jsonIndex === -1 || i !== jsonIndex + 1),
);
const roots = paths.length > 0 ? paths : ['logs'];

function findJsonl(path) {
  let stat;
  try {
    stat = statSync(path);
  } catch {
    console.error(`Not found: ${path}`);
    process.exit(2);
  }
  if (stat.isFile()) return path.endsWith('.jsonl') ? [path] : [];
  return readdirSync(path).flatMap((name) => findJsonl(join(path, name)));
}

/** Turns one line of either format into `{ kind, time, body }`, or null. */
function normalise(record) {
  if (typeof record.type === 'string') {
    return { kind: record.type, time: record.timestamp, body: record, local: true };
  }
  const kind = Object.keys(record).find((key) => key !== 'created_at');
  if (!kind) return null;
  const outer = record[kind];
  const body =
    outer && typeof outer === 'object' && outer.internal_anthropic_catchall
      ? { ...outer, ...outer.internal_anthropic_catchall }
      : outer;
  return { kind, time: body?.timestamp ?? record.created_at, body, local: false };
}

const HUMAN_MESSAGE = /<message\b([^>]*)>([\s\S]*?)<\/message>/g;
const RELAY_NOTE = /<note>([\s\S]*?)<\/note>/g;
const SKIPPED_TEXT =
  /^(<local-command|<system-reminder|<session-context|<command-message|<task-notification|This session is being continued|Caveat:)/;

/** Pulls the person's own words out of a user message. Returns prompts and coordinator briefs. */
function readUserText(text, synthetic) {
  const prompts = [];
  const briefs = [];
  if (text.includes('<wake') || text.includes('<relay')) {
    for (const [, attrs, inner] of text.matchAll(HUMAN_MESSAGE)) {
      if (attrs.includes('from="human"') && attrs.includes('trigger="true"')) {
        prompts.push({ id: attrs.match(/(?:^|\s)id="([^"]+)"/)?.[1], text: inner.trim() });
      }
    }
    for (const [, note] of text.matchAll(RELAY_NOTE)) briefs.push(note.trim());
    return { prompts, briefs };
  }
  if (synthetic) return { prompts, briefs };
  const command = text.match(/<command-name>([^<]*)<\/command-name>[\s\S]*?<command-args>([^<]*)/);
  if (command) {
    prompts.push({ text: `${command[1].trim()} ${command[2].trim()}`.trim() });
  } else if (text.trim() && !SKIPPED_TEXT.test(text.trimStart())) {
    prompts.push({ text: text.trim() });
  }
  return { prompts, briefs };
}

function commandKey(command) {
  return command
    .replace(/^\s*cd\s+("[^"]*"|\S+)\s*(&&|;)\s*/, '')
    .replace(/\s+/g, ' ')
    .slice(0, 70);
}

const TEST_COMMAND = /\b(jest|npm (run )?test|npm run (test:\w+|typecheck|lint)|tsc --noEmit)\b/;

function analyse(file) {
  const calls = new Map();
  const toolIds = new Set();
  const tools = new Map();
  const commands = new Map();
  const costs = new Map();
  const reportedOutput = new Map();
  const prompts = [];
  let briefChars = 0;
  let briefs = 0;
  let firstBrief;
  let title;
  let first;
  let last;
  let toolErrors = 0;
  let interrupts = 0;
  let compactions = 0;
  let testRuns = 0;
  let format;

  const lines = readFileSync(file, 'utf8').split('\n');
  for (const line of lines) {
    if (!line.trim()) continue;
    let record;
    try {
      record = normalise(JSON.parse(line));
    } catch {
      continue;
    }
    if (!record?.body) continue;
    const { kind, time, body } = record;
    format ??= record.local ? 'local' : 'cloud';
    if (time) {
      first = !first || time < first ? time : first;
      last = !last || time > last ? time : last;
    }

    if (kind === 'custom-title') title = body.customTitle;
    if (kind === 'cost-state') {
      costs.set(body.startTime ?? body.sessionId, body.totalCostUSD ?? 0);
    }
    if (kind === 'result' && typeof body.total_cost_usd === 'number') {
      const key = body.session_id ?? 'cloud';
      costs.set(key, Math.max(costs.get(key) ?? 0, body.total_cost_usd));
      const output = Object.values(body.modelUsage ?? {}).reduce(
        (n, usage) => n + (usage.outputTokens ?? 0),
        0,
      );
      reportedOutput.set(key, Math.max(reportedOutput.get(key) ?? 0, output));
    }
    if (kind === 'system' && body.subtype === 'compact_boundary') compactions += 1;

    const message = body.message;
    if (kind === 'assistant' && message) {
      const id = message.id ?? `${time}-${calls.size}`;
      const sub = Boolean(body.isSidechain || body.parent_tool_use_id);
      const usage = message.usage ?? {};
      const context =
        (usage.input_tokens ?? 0) +
        (usage.cache_read_input_tokens ?? 0) +
        (usage.cache_creation_input_tokens ?? 0);
      const previous = calls.get(id);
      calls.set(id, {
        model: message.model,
        sub,
        context: Math.max(previous?.context ?? 0, context),
        cacheRead: Math.max(previous?.cacheRead ?? 0, usage.cache_read_input_tokens ?? 0),
        output: Math.max(previous?.output ?? 0, usage.output_tokens ?? 0),
      });
      for (const block of Array.isArray(message.content) ? message.content : []) {
        if (block.type !== 'tool_use' || toolIds.has(block.id)) continue;
        toolIds.add(block.id);
        tools.set(block.name, (tools.get(block.name) ?? 0) + 1);
        const command = block.input?.command;
        if (typeof command === 'string') {
          const key = commandKey(command);
          commands.set(key, (commands.get(key) ?? 0) + 1);
          if (TEST_COMMAND.test(command)) testRuns += 1;
        }
      }
    }

    if (kind === 'user' && message) {
      // Thread wakes and coordinator relays arrive as meta or synthetic messages: read them, but
      // take plain text only from what the person typed.
      const skip = body.isCompactSummary || body.isSidechain;
      const synthetic = Boolean(body.isSynthetic || body.isMeta);
      const content = message.content;
      const texts = [];
      if (typeof content === 'string') texts.push(content);
      for (const block of Array.isArray(content) ? content : []) {
        if (block.type === 'text') texts.push(block.text ?? '');
        if (block.type === 'tool_result' && block.is_error) toolErrors += 1;
      }
      if (skip) continue;
      for (const text of texts) {
        if (text.startsWith('[Request interrupted')) {
          interrupts += 1;
          continue;
        }
        const found = readUserText(text, synthetic);
        for (const prompt of found.prompts)
          prompts.push({ time, text: prompt.text, id: prompt.id });
        briefs += found.briefs.length;
        firstBrief ??= found.briefs[0];
        briefChars += found.briefs.reduce((sum, brief) => sum + brief.length, 0);
      }
    }
  }

  const main = [...calls.values()].filter((c) => !c.sub && c.model !== '<synthetic>' && c.context);
  const sub = [...calls.values()].filter((c) => c.sub && c.model !== '<synthetic>');
  const models = new Map();
  for (const call of [...main, ...sub]) {
    const name = String(call.model)
      .replace(/^claude-/, '')
      .replace(/-\d.*$/, '');
    models.set(name, (models.get(name) ?? 0) + 1);
  }
  const contexts = main.map((c) => c.context);
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  const sorted = (map) => [...map.entries()].sort((a, b) => b[1] - a[1]);
  const fileName = basename(file, '.jsonl');
  // Cloud exports keep only the first streamed usage of each call, so their own totals win.
  const callOutput = sum([...main, ...sub].map((c) => c.output));
  const totalCost = sum([...costs.values()]);

  return {
    file,
    title:
      title ??
      (/\s-\s/.test(fileName) ? fileName.replace(/\s+-\s+\S+$/, '') : undefined) ??
      (firstBrief ?? prompts[0]?.text ?? fileName)
        .replace(/\s+/g, ' ')
        .replace(/^You are (the|a|an) /i, '')
        .trim(),
    format,
    start: first,
    end: last,
    minutes: first && last ? Math.round((Date.parse(last) - Date.parse(first)) / 60000) : 0,
    models: Object.fromEntries(models),
    apiCalls: main.length,
    subagentCalls: sub.length,
    context: {
      start: contexts[0] ?? 0,
      avg: contexts.length ? Math.round(sum(contexts) / contexts.length) : 0,
      peak: contexts.length ? Math.max(...contexts) : 0,
    },
    cacheReadTokens: sum([...main, ...sub].map((c) => c.cacheRead)),
    outputTokens: Math.max(callOutput, sum([...reportedOutput.values()])),
    costUSD: totalCost > 0 ? Math.round(totalCost * 100) / 100 : null,
    toolCalls: sum([...tools.values()]),
    tools: Object.fromEntries(sorted(tools)),
    testRuns,
    repeatedCommands: sorted(commands)
      .filter(([, n]) => n >= 3)
      .slice(0, 3)
      .map(([command, count]) => ({ command, count })),
    toolErrors,
    interrupts,
    compactions,
    briefs,
    briefChars,
    prompts,
  };
}

const files = roots
  .flatMap(findJsonl)
  .map((file) => ({ file, mtime: statSync(file).mtimeMs }))
  .sort((a, b) => a.mtime - b.mtime)
  .map(({ file }) => file);
if (files.length === 0) {
  console.error(`No .jsonl files in ${roots.join(', ')}.`);
  process.exit(2);
}
const sessions = files.map(analyse);

const k = (n) => `${Math.round(n / 1000)}k`;
const m = (n) => `${(n / 1e6).toFixed(1)}M`;
const clock = (iso) =>
  iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : '';
const cost = (usd) => (usd === null ? '–' : `$${usd.toFixed(2)}`);
const modelText = (models) =>
  Object.entries(models)
    .map(([name, n]) => `${name} ${n}`)
    .join(', ');

const header = [
  '#',
  'Session',
  'Fmt',
  'Start',
  'Min',
  'Models (calls)',
  'Calls',
  'Ctx start/avg/peak',
  'Cache read',
  'Output',
  'Cost',
  'Tools',
  'Tests',
  'Errors',
  'Prompts',
];
const rows = sessions.map((s, i) => [
  String(i + 1),
  s.title.slice(0, 40),
  s.format,
  clock(s.start),
  String(s.minutes),
  modelText(s.models),
  String(s.apiCalls + s.subagentCalls),
  `${k(s.context.start)}/${k(s.context.avg)}/${k(s.context.peak)}`,
  m(s.cacheReadTokens),
  k(s.outputTokens),
  cost(s.costUSD),
  String(s.toolCalls),
  String(s.testRuns),
  String(s.toolErrors),
  String(s.prompts.length),
]);
const sum = (values) => values.reduce((a, b) => a + b, 0);
const total = (pick) => sum(sessions.map(pick));
const knownCosts = sessions.filter((s) => s.costUSD !== null);
rows.push([
  '',
  'Total',
  '',
  '',
  String(total((s) => s.minutes)),
  '',
  String(total((s) => s.apiCalls + s.subagentCalls)),
  '',
  m(total((s) => s.cacheReadTokens)),
  k(total((s) => s.outputTokens)),
  knownCosts.length
    ? `${cost(sum(knownCosts.map((s) => s.costUSD)))}${knownCosts.length < sessions.length ? '+' : ''}`
    : '–',
  String(total((s) => s.toolCalls)),
  String(total((s) => s.testRuns)),
  String(total((s) => s.toolErrors)),
  // A thread's first wake repeats the person's message, so the total counts each message once.
  String(new Set(sessions.flatMap((s) => s.prompts.map((p) => p.id ?? `${p.time}${p.text}`))).size),
]);
const widths = header.map((h, c) => Math.max(h.length, ...rows.map((r) => r[c].length)));
const format = (cells) =>
  cells
    .map((cell, c) => cell.padEnd(widths[c]))
    .join('  ')
    .trimEnd();
console.log(format(header));
console.log(widths.map((w) => '-'.repeat(w)).join('  '));
rows.forEach((row, i) => {
  if (i === rows.length - 1) console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  console.log(format(row));
});
console.log(
  '\nTests = jest, npm test, typecheck and lint runs. Cost "+" = some files have no cost record.',
);

console.log('\nDetails');
sessions.forEach((s, i) => {
  const notes = [
    `top tools: ${
      Object.entries(s.tools)
        .slice(0, 5)
        .map(([name, n]) => `${name} ${n}`)
        .join(', ') || 'none'
    }`,
  ];
  if (s.subagentCalls) notes.push(`${s.subagentCalls} subagent calls in this file`);
  if (s.compactions) notes.push(`${s.compactions} compaction(s)`);
  if (s.interrupts) notes.push(`${s.interrupts} interrupt(s)`);
  if (s.briefs) {
    notes.push(`${s.briefs} coordinator brief(s), ~${Math.round(s.briefChars / 4)} tokens`);
  }
  console.log(`${i + 1}. ${s.title} (${basename(s.file)})`);
  console.log(`   ${notes.join('; ')}`);
  for (const r of s.repeatedCommands) console.log(`   repeated ${r.count}x: ${r.command}`);
  if (showPrompts) {
    for (const p of s.prompts) {
      console.log(`   > ${clock(p.time)}  ${p.text.replace(/\s+/g, ' ').slice(0, 160)}`);
    }
  }
});

if (jsonOut) {
  writeFileSync(jsonOut, `${JSON.stringify(sessions, null, 2)}\n`);
  console.log(`\nJSON written to ${jsonOut}`);
}
