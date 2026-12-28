#!/usr/bin/env node
/**
 * Renders the game's own sounds: every `sound-sources/<bank>/<cue>.mid` becomes
 * `assets/sounds/<bank>/<cue>.m4a`. The MIDI files hold the notes, this script holds the
 * instruments and the loudness. The `mix` bank also reads the Classic files, by the recipes of
 * `sound-mix.mjs`, and every sound of it gets the shared finish and room of `sound-room.mjs`. The
 * `.m4a` files are never edited by hand.
 *
 *   npm run render:sounds [-- --cue place]
 *
 * Needs `ffmpeg` on the PATH. CI never runs it.
 */
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { finishMix, MIX_PARTS, MIX_RECIPES } from './sound-mix.mjs';
import { createNoise, inTinyRoom, ROOM_SECONDS } from './sound-room.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = join(ROOT, 'sound-sources');
const OUTPUT = join(ROOT, 'assets', 'sounds');

const SAMPLE_RATE = 44100;
/** Shorter preloaded files can be silent on their first play on Android (expo/expo#52724). */
const FILE_SECONDS = 1.1;
const PARTIAL_LIMIT_HZ = 16000;
const SILENCE_DB = -50;
const PEAK_LIMIT_DB = -1.5;
const LOUDNESS_WINDOW_SECONDS = 0.05;

/**
 * Per cue: the longest audible length in seconds, without the room that the mix bank adds, and the
 * loudest 50 ms in dBFS.
 */
const CUES = {
  tap: { limit: 0.3, loudness: -24 },
  draw: { limit: 0.3, loudness: -20 },
  'draw-classic': { limit: 0.3, loudness: -20 },
  place: { limit: 0.3, loudness: -20 },
  'place-kalimba': { limit: 0.3, loudness: -20 },
  'foundation-chord': { limit: 0.5, loudness: -18 },
  'foundation-hop': { limit: 0.5, loudness: -18 },
  undo: { limit: 0.3, loudness: -20 },
  thud: { limit: 0.3, loudness: -20 },
  recycle: { limit: 0.8, loudness: -17 },
  'send-back': { limit: 0.8, loudness: -17 },
  restart: { limit: 0.8, loudness: -17 },
  deal: { limit: 0.8, loudness: -17 },
  error: { limit: 0.8, loudness: -17 },
  unlock: { limit: 0.8, loudness: -15 },
  grant: { limit: 0.8, loudness: -15 },
  category: { limit: 1.0, loudness: -15 },
  win: { limit: 2.5, loudness: -14 },
  lose: { limit: 2.5, loudness: -14 },
};

const amplitude = (db) => 10 ** (db / 20);
const decibels = (value) => 20 * Math.log10(value);
const samplesOf = (seconds) => Math.round(seconds * SAMPLE_RATE);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// --- MIDI ---------------------------------------------------------------------------------------

/** Parses a format 0 file into notes with their start and length in seconds. */
function parseMidi(bytes) {
  let at = 0;
  const byte = () => {
    if (at >= bytes.length) {
      throw new Error('the file ends early');
    }
    return bytes[at++];
  };
  const bigEndian = (length) => {
    let value = 0;
    for (let i = 0; i < length; i++) {
      value = value * 256 + byte();
    }
    return value;
  };
  const variableLength = () => {
    let value = 0;
    let next;
    do {
      next = byte();
      value = value * 128 + (next & 0x7f);
    } while (next & 0x80);
    return value;
  };
  const chunk = () => String.fromCharCode(byte(), byte(), byte(), byte());

  if (chunk() !== 'MThd') {
    throw new Error('not a MIDI file');
  }
  const headerLength = bigEndian(4);
  const format = bigEndian(2);
  const tracks = bigEndian(2);
  const division = bigEndian(2);
  at += headerLength - 6;
  if (format !== 0 || tracks !== 1) {
    throw new Error(`only format 0 is supported, got format ${format} with ${tracks} tracks`);
  }
  if (division & 0x8000) {
    throw new Error('SMPTE time division is not supported');
  }
  if (chunk() !== 'MTrk') {
    throw new Error('the track chunk is missing');
  }
  const trackLength = bigEndian(4);
  const end = at + trackLength;

  let seconds = 0;
  let secondsPerTick = 500000 / 1e6 / division;
  let status = null;
  const programs = new Map();
  const open = new Map();
  const notes = [];
  while (at < end) {
    seconds += variableLength() * secondsPerTick;
    let first = byte();
    if (first === 0xff) {
      const type = byte();
      const length = variableLength();
      if (type === 0x51) {
        secondsPerTick = bigEndian(length) / 1e6 / division;
      } else {
        // Names, signatures and the end of the track change no sound.
        at += length;
      }
      status = null;
      continue;
    }
    let data;
    if (first & 0x80) {
      status = first;
      data = byte();
    } else if (status !== null) {
      data = first;
    } else {
      throw new Error('a data byte has no status byte');
    }
    const kind = status & 0xf0;
    const channel = status & 0x0f;
    if (kind === 0xc0) {
      programs.set(channel, data);
    } else if (kind === 0x80 || kind === 0x90) {
      const velocity = byte();
      const key = channel * 128 + data;
      const started = open.get(key);
      if (started !== undefined) {
        notes.push({ ...started, length: seconds - started.start });
        open.delete(key);
      }
      if (kind === 0x90 && velocity > 0) {
        const program = programs.get(channel);
        if (program === undefined) {
          throw new Error(`channel ${channel} plays a note before a program change`);
        }
        open.set(key, { start: seconds, note: data, velocity, program });
      }
    } else {
      throw new Error(`unsupported MIDI event 0x${status.toString(16)}`);
    }
  }
  if (open.size > 0) {
    throw new Error('a note is never switched off');
  }
  if (notes.length === 0) {
    throw new Error('there are no notes');
  }
  return notes;
}

// --- Instruments --------------------------------------------------------------------------------

/** A one-pole low-pass filter. */
function createLowPass(cutoff) {
  const weight = 1 - Math.exp((-2 * Math.PI * cutoff) / SAMPLE_RATE);
  let value = 0;
  return (input) => (value += weight * (input - value));
}

/** Adds decaying sines: `{ ratio, gain, decay }`, the decay being the time constant in seconds. */
function addPartials(out, frequency, partials) {
  for (const { ratio, gain, decay } of partials) {
    const hz = frequency * ratio;
    if (hz > PARTIAL_LIMIT_HZ) {
      continue;
    }
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      out[i] += gain * Math.exp(-t / decay) * Math.sin(2 * Math.PI * hz * t);
    }
  }
}

/** Adds a short burst of low-passed noise, the sound of the mallet or the wood. */
function addKnock(out, noise, { seconds, gain, cutoff }) {
  const filter = createLowPass(cutoff);
  const length = Math.min(out.length, samplesOf(seconds));
  for (let i = 0; i < length; i++) {
    out[i] += gain * (1 - i / length) ** 2 * filter(noise());
  }
}

function marimba(out, frequency, noise) {
  const decay = clamp(0.14 * Math.sqrt(523 / frequency), 0.07, 0.22);
  // A phone speaker hardly plays a low fundamental; the overtones carry those notes.
  const low = frequency < 400;
  addPartials(out, frequency, [
    { ratio: 1, gain: low ? 0.7 : 1, decay },
    { ratio: 2, gain: low ? 0.55 : 0, decay: decay * 0.8 },
    { ratio: 4, gain: low ? 0.6 : 0.25, decay: decay / 3 },
    { ratio: 10, gain: 0.08, decay: decay / 8 },
  ]);
  addKnock(out, noise, { seconds: 0.005, gain: 0.35, cutoff: 2500 });
}

function kalimba(out, frequency, noise) {
  const decay = clamp(0.2 * Math.sqrt(784 / frequency), 0.12, 0.26);
  addPartials(out, frequency, [
    { ratio: 1, gain: 1, decay },
    { ratio: 6.3, gain: 0.2, decay: 0.03 },
    { ratio: 17.5, gain: 0.07, decay: 0.012 },
  ]);
  addKnock(out, noise, { seconds: 0.003, gain: 0.15, cutoff: 5000 });
}

/** Karplus-Strong: a filtered noise burst circulating in a delay line. */
function softPluck(out, frequency, noise) {
  // The loop filter delays half a sample; an all-pass filter adds the remaining fraction.
  const delay = SAMPLE_RATE / frequency - 0.5;
  const whole = Math.floor(delay - 0.1);
  const fraction = delay - whole;
  const allPass = (1 - fraction) / (1 + fraction);
  const loss = 10 ** (-3 / (0.32 * frequency));
  const filter = createLowPass(3500);
  // A finger pulls the string into a triangle a fifth along it; the noise adds the nail.
  const pick = whole / 5;
  const line = Float64Array.from({ length: whole }, (_, i) => {
    const shape = i < pick ? i / pick : (whole - i) / (whole - pick);
    return shape + 0.25 * filter(noise());
  });
  const mean = line.reduce((sum, value) => sum + value, 0) / whole;
  for (let i = 0; i < whole; i++) {
    line[i] -= mean;
  }
  let previous = 0;
  let passIn = 0;
  let passOut = 0;
  for (let i = 0; i < out.length; i++) {
    const read = line[i % whole];
    out[i] += read;
    const averaged = loss * 0.5 * (read + previous);
    previous = read;
    passOut = allPass * averaged + passIn - allPass * passOut;
    passIn = averaged;
    line[i % whole] = passOut;
  }
}

/** A muted wood knock: short damped partials with noise. Low notes ring longer and duller. */
function woodKnock(out, frequency, noise) {
  const decay = clamp(10 / frequency, 0.006, 0.04);
  const low = frequency < 400;
  addPartials(out, frequency, [
    { ratio: 1, gain: low ? 0.6 : 1, decay },
    { ratio: 2.7, gain: low ? 0.9 : 0.45, decay: decay * 0.6 },
    { ratio: 4.2, gain: low ? 0.35 : 0.2, decay: decay * 0.35 },
  ]);
  addKnock(out, noise, { seconds: decay * 0.8, gain: 0.8, cutoff: frequency * 5 });
}

/** 40 ms of inharmonic partials between 2 and 6 kHz. The note does not change it. */
function metallicClick(out, _frequency, noise) {
  const click = new Float64Array(Math.min(out.length, samplesOf(0.04)));
  addPartials(click, 1, [
    { ratio: 2150, gain: 1, decay: 0.012 },
    { ratio: 2930, gain: 0.8, decay: 0.01 },
    { ratio: 3710, gain: 0.65, decay: 0.009 },
    { ratio: 4570, gain: 0.5, decay: 0.007 },
    { ratio: 5590, gain: 0.35, decay: 0.006 },
  ]);
  addKnock(click, noise, { seconds: 0.004, gain: 0.8, cutoff: 8000 });
  for (let i = 0; i < click.length; i++) {
    out[i] += click[i] * Math.min(1, (click.length - i) / samplesOf(0.008));
  }
}

/** By General MIDI program (0-based), so the files also sound sensible in any MIDI editor. */
const INSTRUMENTS = {
  12: marimba,
  24: softPluck,
  108: kalimba,
  112: metallicClick,
  115: woodKnock,
};

// --- Rendering ----------------------------------------------------------------------------------

const ATTACK_SECONDS = 0.0015;
/** How fast a note dies once it is switched off (time constant). */
const RELEASE_SECONDS = 0.03;

function synthesize(notes, seed) {
  const tail = 8 * RELEASE_SECONDS;
  const total = Math.max(...notes.map((note) => note.start + note.length)) + tail;
  const mix = new Float64Array(samplesOf(total));
  notes.forEach((note, index) => {
    const instrument = INSTRUMENTS[note.program];
    if (instrument === undefined) {
      throw new Error(`no instrument for program ${note.program}`);
    }
    const frequency = 440 * 2 ** ((note.note - 69) / 12);
    const voice = new Float64Array(samplesOf(note.length + tail));
    instrument(voice, frequency, createNoise(seed + index));
    const start = samplesOf(note.start);
    const level = (note.velocity / 127) ** 1.5;
    for (let i = 0; i < voice.length && start + i < mix.length; i++) {
      const t = i / SAMPLE_RATE;
      const attack = Math.min(1, t / ATTACK_SECONDS);
      const release = t > note.length ? Math.exp(-(t - note.length) / RELEASE_SECONDS) : 1;
      mix[start + i] += level * attack * release * voice[i];
    }
  });
  return mix;
}

const peakOf = (samples) => samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);

/** Cuts the inaudible tail and ends on a short raised-cosine fade, so nothing clicks. */
function fadeOut(samples) {
  const floor = peakOf(samples) * amplitude(-55);
  let end = samples.length;
  while (end > 1 && Math.abs(samples[end - 1]) < floor) {
    end--;
  }
  const out = samples.slice(0, end);
  const fade = Math.min(out.length, samplesOf(0.012));
  for (let i = 0; i < fade; i++) {
    out[out.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
  }
  return out;
}

/** The RMS of the loudest 50 ms window. */
function loudnessOf(samples) {
  const window = samplesOf(LOUDNESS_WINDOW_SECONDS);
  let sum = 0;
  let loudest = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] ** 2;
    if (i >= window) {
      sum -= samples[i - window] ** 2;
    }
    loudest = Math.max(loudest, sum);
  }
  return Math.sqrt(loudest / window);
}

/** Sets the loudness, checks the limits and pads the sound to the shortest safe file length. */
function master(samples, { limit, loudness }) {
  const gain = amplitude(loudness) / loudnessOf(samples);
  return pad(
    samples.map((value) => value * gain),
    limit,
  );
}

/** Checks the peak and the length, and pads the sound to the shortest safe file length. */
function pad(scaled, limit) {
  const peak = decibels(peakOf(scaled));
  if (peak > PEAK_LIMIT_DB) {
    throw new Error(`peaks at ${peak.toFixed(1)} dBFS, above ${PEAK_LIMIT_DB}`);
  }
  let audible = scaled.length;
  while (audible > 0 && Math.abs(scaled[audible - 1]) <= amplitude(SILENCE_DB)) {
    audible--;
  }
  const seconds = audible / SAMPLE_RATE;
  if (seconds > limit) {
    throw new Error(
      `is above ${SILENCE_DB} dBFS until ${seconds.toFixed(3)} s, longer than ${limit} s`,
    );
  }

  const padded = new Float64Array(Math.max(scaled.length, samplesOf(FILE_SECONDS)));
  padded.set(scaled);
  return { samples: padded, seconds, peak };
}

/** A 16-bit mono WAV file. */
function toWav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    data.writeInt16LE(Math.round(clamp(samples[i], -1, 1) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

function encode(wavPath, outPath) {
  // ffmpeg's default AAC coder distorts these pure tones and makes some up to 1 dB louder.
  const run = spawnSync(
    'ffmpeg',
    [
      ...['-hide_banner', '-loglevel', 'error', '-y', '-i', wavPath],
      ...['-c:a', 'aac', '-aac_coder', 'fast', '-b:a', '96k'],
      ...['-movflags', '+faststart', '-map_metadata', '-1'],
      ...['-fflags', '+bitexact', '-flags:a', '+bitexact', outPath],
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
  if (run.status !== 0) {
    throw new Error('ffmpeg could not encode it');
  }
}

// --- Sources ------------------------------------------------------------------------------------

const notesOf = (bank, name) => parseMidi(readFileSync(join(SOURCES, bank, `${name}.mid`)));

function synthOf(bank, name) {
  const seed = [...name].reduce((hash, char) => hash * 31 + char.charCodeAt(0), 7) >>> 0;
  return fadeOut(synthesize(notesOf(bank, name), seed));
}

/** The mono samples of one of the Classic files. */
function classicSamples(name) {
  const path = join(OUTPUT, `${name}.m4a`);
  const run = spawnSync(
    'ffmpeg',
    [
      ...['-hide_banner', '-loglevel', 'error', '-i', path],
      ...['-f', 'f32le', '-ac', '1', '-ar', String(SAMPLE_RATE), '-'],
    ],
    { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 2 ** 26 },
  );
  if (run.status !== 0) {
    throw new Error(`ffmpeg could not read ${name}.m4a`);
  }
  return Float64Array.from({ length: run.stdout.length / 4 }, (_, i) =>
    run.stdout.readFloatLE(i * 4),
  );
}

/** The finished sound of one cue of one bank. */
function renderCue(bank, cue) {
  if (bank !== 'mix') {
    return master(synthOf(bank, cue), CUES[cue]);
  }
  const recipe = MIX_RECIPES[cue];
  if (recipe === undefined) {
    throw new Error('has no mix recipe');
  }
  const sound = recipe({
    cue,
    classic: classicSamples,
    notes: (name) => notesOf(bank, name),
    synth: (name) => synthOf(bank, name),
  });
  const { limit, loudness } = CUES[cue];
  const withRoom = limit + ROOM_SECONDS;
  return pad(finishMix(inTinyRoom(sound, limit), { limit: withRoom, loudness }), withRoom);
}

/**
 * The sounds of a bank: one per MIDI file. The mix also has recipes without one; a MIDI file there
 * without a recipe stays in the list, so that it is reported.
 */
function cuesOf(bank) {
  const files = readdirSync(join(SOURCES, bank))
    .filter((file) => file.endsWith('.mid'))
    .map((file) => file.replace(/\.mid$/, ''));
  const cues =
    bank === 'mix'
      ? [...Object.keys(MIX_RECIPES), ...files.filter((name) => !MIX_PARTS.includes(name))]
      : files;
  return [...new Set(cues)].sort();
}

// --- Command line -------------------------------------------------------------------------------

function fail(message) {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const only = args[0] === '--cue' ? args[1] : undefined;
if (args.length > 0 && (only === undefined || args.length > 2)) {
  fail('Usage: npm run render:sounds [-- --cue <name>]');
}
if (only !== undefined && !(only in CUES)) {
  fail(`Unknown cue "${only}". Known cues: ${Object.keys(CUES).join(', ')}.`);
}
if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status !== 0) {
  fail('ffmpeg is missing: install it and make sure it is on the PATH.');
}

const temp = mkdtempSync(join(tmpdir(), 'render-sounds-'));
let failed = false;
let rendered = 0;
try {
  for (const bank of readdirSync(SOURCES, { withFileTypes: true })) {
    if (!bank.isDirectory()) {
      continue;
    }
    for (const cue of cuesOf(bank.name)) {
      if (only !== undefined && cue !== only) {
        continue;
      }
      const name = `${bank.name}/${cue}`;
      try {
        if (!(cue in CUES)) {
          throw new Error('has no entry in the cue table');
        }
        const sound = renderCue(bank.name, cue);
        const wav = join(temp, `${cue}.wav`);
        writeFileSync(wav, toWav(sound.samples));
        mkdirSync(join(OUTPUT, bank.name), { recursive: true });
        encode(wav, join(OUTPUT, bank.name, `${cue}.m4a`));
        rendered++;
        console.log(
          `${name}: audible ${sound.seconds.toFixed(2)} s, peak ${sound.peak.toFixed(1)} dBFS`,
        );
      } catch (error) {
        failed = true;
        console.error(`${name}: ${error.message}`);
      }
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
if (failed) {
  process.exit(1);
}
if (rendered === 0) {
  fail('No sound was found to render.');
}
