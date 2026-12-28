/**
 * What every sound of the Mix bank shares
 * (`docs/adr/0064-the-default-sounds-share-one-finish-and-room.md`): the same low and high cut, and
 * the same tiny wooden room. `render-sounds.mjs` then sets the loudness.
 */
import { convolve, fadeEdges, highPass, mix } from './sound-mix.mjs';

const SAMPLE_RATE = 44100;
const LOW_CUT_HZ = 160;
const HIGH_CUT_HZ = 11000;

/** How much longer than its dry sound a cue may ring. */
export const ROOM_SECONDS = 0.075;
/** The time in which the reverb falls by 60 dB. */
const REVERB_SECONDS = 0.0875;
const TAIL_START_SECONDS = 0.003;
const TAIL_RISE_SECONDS = 0.0025;
const TAIL_LEVEL = 0.36;
/** The first echoes off the walls: `[seconds, gain]`. */
const REFLECTIONS = [
  [0.00175, 0.16],
  [0.00275, -0.12],
  [0.00425, 0.1],
  [0.00575, -0.07],
];
/**
 * A room this small makes some notes louder and swallows others. Of 150 seeds this one treats the
 * game's notes, C4 to C6, most evenly.
 */
const ROOM_SEED = 144;

const samplesOf = (seconds) => Math.floor(seconds * SAMPLE_RATE);

/** A small seeded generator (mulberry32), so a second run gives the same samples. */
export function createNoise(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

/** Two one-pole low-passes in a row. */
function softTop(samples, cutoff) {
  const weight = 1 - Math.exp((-2 * Math.PI * cutoff) / SAMPLE_RATE);
  let first = 0;
  let second = 0;
  return samples.map((value) => {
    first += weight * (value - first);
    second += weight * (first - second);
    return second;
  });
}

/** What the room answers to a single click: a fading noise tail and the first echoes. */
function createRoom() {
  const noise = createNoise(ROOM_SEED);
  const tail = new Float64Array(samplesOf(REVERB_SECONDS * 1.2));
  for (let i = samplesOf(TAIL_START_SECONDS); i < tail.length; i++) {
    const t = i / SAMPLE_RATE;
    const rise = Math.min(1, (t - TAIL_START_SECONDS) / TAIL_RISE_SECONDS);
    tail[i] = noise() * 10 ** ((-3 * t) / REVERB_SECONDS) * rise;
  }
  const wooden = softTop(highPass(tail, 350), 4500);
  const energy = Math.sqrt(wooden.reduce((sum, value) => sum + value ** 2, 0));
  const room = wooden.map((value) => (value / energy) * TAIL_LEVEL);
  for (const [seconds, gain] of REFLECTIONS) {
    room[samplesOf(seconds)] += gain;
  }
  return room;
}

const ROOM = createRoom();

/** The sound, at most `limit` seconds of it, with the shared low and high cut, in the shared room. */
export function inTinyRoom(samples, limit) {
  const dry = fadeEdges(samples.slice(0, samplesOf(limit)), 0, Math.min(0.09, limit * 0.25));
  // Room for the filters to ring out.
  const extended = mix([dry], [new Float64Array(samplesOf(0.05)), dry.length / SAMPLE_RATE]);
  const cut = softTop(highPass(extended, LOW_CUT_HZ), HIGH_CUT_HZ);
  return mix([cut], [convolve(cut, ROOM)]);
}
