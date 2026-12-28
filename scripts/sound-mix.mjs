/**
 * The recipes of the Mix bank (`docs/adr/0062-every-sound-but-draw-starts-with-the-mix.md`):
 * every sound is built from its Classic file and the notes of `sound-sources/mix/<cue>.mid`. Draw's
 * Classic version has a recipe here too, without notes.
 * `render-sounds.mjs` reads and writes the files; this module only does the arithmetic on samples.
 */
const SAMPLE_RATE = 44100;

const samplesOf = (seconds) => Math.floor(seconds * SAMPLE_RATE);
const amplitude = (db) => 10 ** (db / 20);
const frequencyOf = (note) => 440 * 2 ** ((note - 69) / 12);
const peakOf = (samples) => samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);

// --- Signal helpers -----------------------------------------------------------------------------

/** The RMS of the loudest 50 ms window. */
function loudestOf(samples) {
  const window = samplesOf(0.05);
  let sum = 0;
  let loudest = 0;
  for (let i = 0; i < Math.max(samples.length, window); i++) {
    sum += (samples[i] ?? 0) ** 2;
    if (i >= window) {
      sum -= (samples[i - window] ?? 0) ** 2;
    }
    loudest = Math.max(loudest, sum);
  }
  return Math.sqrt(loudest / window);
}

/** Scales the sound so that its loudest 50 ms are at `db` dBFS. */
function atLoudness(samples, db) {
  const gain = amplitude(db) / loudestOf(samples);
  return samples.map((value) => value * gain);
}

/** Adds signals; each part is `[samples, start in seconds]`. */
export function mix(...parts) {
  const length = Math.max(
    ...parts.map(([samples, start = 0]) => samplesOf(start) + samples.length),
  );
  const out = new Float64Array(length);
  for (const [samples, start = 0] of parts) {
    const offset = samplesOf(start);
    for (let i = 0; i < samples.length; i++) {
      out[offset + i] += samples[i];
    }
  }
  return out;
}

/** An in-place radix-2 FFT of a power-of-two length; `sign` is -1 forward and 1 back. */
function fft(real, imaginary, sign) {
  const size = real.length;
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imaginary[i], imaginary[j]] = [imaginary[j], imaginary[i]];
    }
  }
  for (let length = 2; length <= size; length *= 2) {
    const half = length / 2;
    for (let k = 0; k < half; k++) {
      const cos = Math.cos((2 * Math.PI * k) / length);
      const sin = sign * Math.sin((2 * Math.PI * k) / length);
      for (let i = k; i < size; i += length) {
        const re = real[i + half] * cos - imaginary[i + half] * sin;
        const im = real[i + half] * sin + imaginary[i + half] * cos;
        real[i + half] = real[i] - re;
        imaginary[i + half] = imaginary[i] - im;
        real[i] += re;
        imaginary[i] += im;
      }
    }
  }
}

const powerOfTwo = (length) => 2 ** Math.ceil(Math.log2(length));

/** Scales every frequency by `gainAt(hz)`, without phase shift. */
function filtered(samples, gainAt) {
  const size = powerOfTwo(samples.length + SAMPLE_RATE / 4);
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  real.set(samples);
  fft(real, imaginary, -1);
  for (let i = 0; i < size; i++) {
    const gain = gainAt((Math.min(i, size - i) * SAMPLE_RATE) / size + 0.001);
    real[i] *= gain;
    imaginary[i] *= gain;
  }
  fft(real, imaginary, 1);
  return real.slice(0, samples.length).map((value) => value / size);
}

/** A second-order high-pass. */
export const highPass = (samples, cutoff) =>
  filtered(samples, (hz) => 1 / Math.sqrt(1 + (cutoff / hz) ** 4));

/** A second-order low-pass. */
const lowPass = (samples, cutoff) =>
  filtered(samples, (hz) => 1 / Math.sqrt(1 + (hz / cutoff) ** 4));

export function convolve(a, b) {
  const size = powerOfTwo(a.length + b.length - 1);
  const [aRe, aIm, bRe, bIm] = Array.from({ length: 4 }, () => new Float64Array(size));
  aRe.set(a);
  bRe.set(b);
  fft(aRe, aIm, -1);
  fft(bRe, bIm, -1);
  for (let i = 0; i < size; i++) {
    const re = aRe[i] * bRe[i] - aIm[i] * bIm[i];
    aIm[i] = aRe[i] * bIm[i] + aIm[i] * bRe[i];
    aRe[i] = re;
  }
  fft(aRe, aIm, 1);
  return aRe.slice(0, a.length + b.length - 1).map((value) => value / size);
}

/** Cuts the silence before a Classic file's first sound. */
function trimLead(samples) {
  const threshold = peakOf(samples) * amplitude(-30);
  const first = samples.findIndex((value) => Math.abs(value) > threshold);
  const out = samples.slice(Math.max(0, first - samplesOf(0.003)));
  return fadeEdges(out, 0.002, 0);
}

/** Linear fades in and out, in seconds. */
export function fadeEdges(samples, start, end) {
  const out = samples.slice();
  const rise = Math.min(out.length, samplesOf(start));
  for (let i = 0; i < rise; i++) {
    out[i] *= i / (rise - 1);
  }
  const fall = Math.min(out.length, samplesOf(end));
  for (let i = 0; i < fall; i++) {
    out[out.length - 1 - i] *= i / (fall - 1);
  }
  return out;
}

/** Moves a sample in pitch by resampling it, which also changes its length. */
function pitched(samples, semitones) {
  const ratio = 2 ** (semitones / 12);
  const out = new Float64Array(Math.ceil((samples.length - 1) / ratio));
  for (let i = 0; i < out.length; i++) {
    const at = i * ratio;
    const low = Math.floor(at);
    out[i] = samples[low] + (at - low) * (samples[low + 1] - samples[low]);
  }
  return out;
}

// --- Fused card sounds: the Classic sound strikes the Marimba's notes ---------------------------

/** The resonances of one note, by the General MIDI program of its instrument. */
function resonancesOf({ note, length, program }) {
  const frequency = frequencyOf(note);
  const low = frequency < 400;
  let partials;
  if (program === 112 || program === 115) {
    // Metallic click and wood knock.
    const decay = Math.min(0.04, Math.max(0.006, 10 / frequency)) * 2.5;
    partials = [
      [1, low ? 0.6 : 1, decay],
      [2.7, low ? 0.7 : 0.45, decay * 0.6],
      [4.2, 0.3, decay * 0.35],
    ];
  } else if (program === 108) {
    // Kalimba.
    const decay = Math.min(0.26, Math.max(0.12, 0.2 * Math.sqrt(784 / frequency)));
    partials = [
      [1, 1, decay],
      [6.3, 0.2, 0.03],
    ];
  } else {
    // Marimba.
    const decay = Math.min(0.22, Math.max(0.07, 0.14 * Math.sqrt(523 / frequency)));
    partials = [
      [1, low ? 0.7 : 1, decay],
      [4, low ? 0.6 : 0.25, decay / 3],
      [10, 0.08, decay / 8],
      ...(low ? [[2, 0.55, decay * 0.8]] : []),
    ];
  }
  const out = new Float64Array(samplesOf(length + 0.25));
  for (const [ratio, gain, decay] of partials) {
    if (frequency * ratio >= 16000) {
      continue;
    }
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      out[i] += gain * Math.exp(-t / decay) * Math.sin(2 * Math.PI * frequency * ratio * t);
    }
  }
  return out.map((value, i) => {
    const after = i / SAMPLE_RATE - length;
    return after > 0 ? value * Math.exp(-after / 0.04) : value;
  });
}

/** Each note rings as resonators struck by the Classic sound as it sounds at that moment. */
function resonate(classic, notes) {
  const strike = samplesOf(0.03);
  const floor = peakOf(classic) * 0.1;
  const rings = notes.map((note) => {
    const at = Math.min(samplesOf(note.start), Math.max(0, classic.length - strike));
    let burst = classic.slice(at, at + strike);
    if (peakOf(burst) < floor) {
      burst = classic.slice(0, strike);
    }
    // The falling half of a Hann window.
    const size = burst.length;
    burst = burst.map(
      (value, i) => value * (0.5 - 0.5 * Math.cos((2 * Math.PI * (size + i)) / (2 * size - 1))),
    );
    const ring = convolve(burst, resonancesOf(note));
    const gain = (note.velocity / 127) ** 1.5 / (peakOf(ring) + 1e-12);
    return [ring.map((value) => value * gain), note.start];
  });
  return mix(...rings);
}

/** The strikes ring on the card sound; only the card's air stays of the Classic sound itself. */
const struckCard =
  (classic) =>
  ({ classic: card, notes, cue }) => {
    const sound = trimLead(card(classic));
    return mix(
      [atLoudness(resonate(highPass(sound, 250), notes(cue)), -18)],
      [atLoudness(highPass(sound, 2500), -27)],
    );
  };

/** A struck card without its bright top, for a sound that plays at almost every move. */
const softCard = (classic) => (parts) => lowPass(struckCard(classic)(parts), 1200);

// --- Fused tunes: the Marimba gives each note its attack, the saxophone its body ----------------

/** The saxophone with the attack at each of `starts` softened, so the strike leads it. */
function softened(body, starts) {
  return body.map((value, i) => {
    const t = i / SAMPLE_RATE;
    return starts.reduce(
      (sample, start) =>
        t >= start ? sample * (1 - 0.85 * Math.exp(-(t - start) / 0.035)) : sample,
      value,
    );
  });
}

function struckTune(body, strikes, softAt) {
  return mix([atLoudness(softened(body, softAt), -20)], [atLoudness(strikes, -18)]);
}

const fusedTune =
  (classic) =>
  ({ classic: tune, notes, synth, cue }) =>
    struckTune(
      highPass(trimLead(tune(classic)), 180),
      synth(cue),
      notes(cue).map((note) => note.start),
    );

/** Where the saxophone's own notes E4 and G4 sit in the Win jingle, in seconds. */
const E4 = [0.125, 0.225];
const G4 = [0.35, 0.56];
/** Win's second phrase, built from those two notes: `[start, source, semitones, length]`. */
const WIN_SECOND_PHRASE = [
  [0.66, E4, 0, 0.12],
  [0.79, G4, 0, 0.12],
  [0.92, G4, 2, 0.12],
  [1.05, G4, 4, 0.2],
  [1.28, G4, 0, 0.3],
];

/** The first phrase as recorded, then a second one, so that Win is as long as its Marimba tune. */
function fusedWin({ classic, notes, synth }) {
  const body = highPass(trimLead(classic('jingles_SAX10')), 180);
  const softAt = [...notes('win').map((note) => note.start), 0.62, 0.62, 0.62, 0.62];
  const second = mix(
    ...WIN_SECOND_PHRASE.map(([start, [from, to], semitones, length]) => {
      const source = body.slice(samplesOf(from), samplesOf(to));
      const note = pitched(source, semitones).slice(0, samplesOf(length));
      return [fadeEdges(note, 0.025, 0.05), start];
    }),
  );
  return mix(
    [struckTune(body, synth('win'), softAt)],
    [atLoudness(second, -20)],
    [atLoudness(synth('win-end'), -18)],
  );
}

// --- Tuned mixes: the Classic sound and its notes, side by side ---------------------------------

/** The card sound leads and a soft pluck sits under it. */
function tunedDraw({ classic, synth }) {
  return mix(
    [atLoudness(highPass(trimLead(classic('card-place-1')), 120), -16)],
    [atLoudness(synth('draw'), -22)],
  );
}

/** The opening of the tuned Win: its notes and saxophone, cut before the second phrase. */
function tunedCategory({ classic, synth }) {
  const whole = mix(
    [atLoudness(highPass(trimLead(classic('jingles_SAX10')), 180), -21)],
    [atLoudness(synth('category'), -18)],
  );
  const cut = whole.slice(0, samplesOf(0.65));
  const fade = samplesOf(0.05);
  for (let i = 0; i < fade; i++) {
    cut[cut.length - 1 - i] *= (i / (fade - 1)) ** 2;
  }
  return cut;
}

/** Where the saxophone's D4 sits in the Win jingle, which is also Category's. */
const D4 = [0, 0.125];

/** Category's blend (saxophone -21, notes -18) on fewer notes, with a little of Place's card. */
const likeCategory =
  (phrase) =>
  ({ classic, synth, cue }) => {
    const body = highPass(trimLead(classic('jingles_SAX10')), 180);
    const sax = mix(
      ...phrase.map(([start, [from, to], semitones, length]) => {
        const note = pitched(body.slice(samplesOf(from), samplesOf(to)), semitones);
        return [
          fadeEdges(note.slice(0, samplesOf(length)), 0.004, Math.min(0.05, length / 2)),
          start,
        ];
      }),
    );
    return mix(
      [atLoudness(sax, -21)],
      [atLoudness(synth(cue), -18)],
      [atLoudness(highPass(trimLead(classic('card-place-3')), 2500), -30)],
    );
  };

// --- The bank -----------------------------------------------------------------------------------

/**
 * One recipe per cue, or per version of one, such as `place-kalimba`. A recipe gets
 * `classic(name)`, the samples of `assets/sounds/<name>.m4a`; `notes(name)` and `synth(name)`, the
 * notes of `sound-sources/mix/<name>.mid` and their sound; and its own name, `cue`.
 */
export const MIX_RECIPES = {
  tap: struckCard('click3'),
  draw: tunedDraw,
  // Draw's Classic version, the default: the recording alone, without the silence before it.
  'draw-classic': ({ classic }) => trimLead(classic('card-place-1')),
  place: softCard('card-place-3'),
  'place-kalimba': softCard('card-place-3'),
  // [start, source, semitones, length] of each saxophone note, an octave under the marimba.
  'foundation-chord': likeCategory([
    [0, G4, 0, 0.21],
    [0, G4, -5, 0.21],
  ]),
  'foundation-hop': likeCategory([
    [0, D4, 0, 0.11],
    [0.105, G4, 0, 0.21],
  ]),
  undo: struckCard('card-shove-2'),
  thud: struckCard('back_003'),
  recycle: struckCard('cards-pack-open-2'),
  'send-back': struckCard('cards-pack-open-2'),
  restart: struckCard('card-fan-1'),
  deal: struckCard('card-fan-1'),
  error: struckCard('select_006'),
  unlock: struckCard('cards-pack-open-2'),
  grant: fusedTune('jingles_SAX02'),
  category: tunedCategory,
  win: fusedWin,
  lose: fusedTune('jingles_SAX07'),
};

/** MIDI files that are a part of a cue's recipe, not a cue of their own. */
export const MIX_PARTS = ['win-end'];

/**
 * Sets the loudness, rounds the peaks that pass -1.6 dBFS, and ends the sound with a fade at
 * `limit` seconds at the latest.
 */
export function finishMix(samples, { limit, loudness }) {
  const peak = amplitude(-1.6);
  const knee = 0.6 * peak;
  let out = atLoudness(samples, loudness);
  if (peakOf(out) > peak) {
    out = out.map((value) => {
      const size = Math.abs(value);
      return size > knee
        ? Math.sign(value) * (knee + (peak - knee) * Math.tanh((size - knee) / (peak - knee)))
        : value;
    });
  }
  const end = samplesOf(limit);
  const fade = samplesOf(Math.min(0.09, limit * 0.25));
  out = out.slice(0, end);
  for (let i = end - fade; i < out.length; i++) {
    out[i] *= (1 - (i - (end - fade)) / (fade - 1)) ** 2;
  }
  let audible = out.length;
  while (audible > 1 && Math.abs(out[audible - 1]) <= amplitude(-55)) {
    audible--;
  }
  return fadeEdges(out.slice(0, audible), 0, 0.01);
}
