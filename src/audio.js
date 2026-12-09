/**
 * Procedural soundtrack for the forest greeting film.
 *
 * All samples are synthesized from oscillators, filtered noise and the bundled
 * meSpeak/eSpeak phoneme engine. No media files, speech APIs, network requests or
 * platform voices are used. The seed, timeline and sample rate determine every
 * sample, making preview and offline export identical.
 *
 * Public API:
 *   await createSoundtrack({ sampleRate: 48000, duration: 14 })
 *   await generateSoundtrackData({ sampleRate: 48000, duration: 14 }) // Node-safe
 *   generateSoundtrackSamples({ sampleRate, duration, speechPCM }) // pure mixer
 *   mouthAt(time) -> number in [0, 1]
 */

const TAU = Math.PI * 2;
export const SPEECH_START = 6.20;
export const SPEECH_END = 7.10;
let activeSpeechEnvelope = null;
let activeSpeechEnvelopeRate = 200;

export const visemes = Object.freeze([
  { time: 6.20, phoneme: 'h', open: 0.06, round: 0.08 },
  { time: 6.28, phoneme: 'eh', open: 0.54, round: 0.03 },
  { time: 6.41, phoneme: 'eh', open: 0.48, round: 0.03 },
  { time: 6.47, phoneme: 'l', open: 0.18, round: 0.12 },
  { time: 6.54, phoneme: 'oh', open: 0.58, round: 0.82 },
  { time: 6.72, phoneme: 'oh', open: 0.56, round: 0.94 },
  { time: 6.91, phoneme: 'oo', open: 0.33, round: 1.00 },
  { time: 7.04, phoneme: 'oo', open: 0.16, round: 0.68 },
  { time: 7.10, phoneme: 'rest', open: 0.00, round: 0.00 },
]);

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, p) => a + (b - a) * p;

/** Friendly /h-eh-l-oh-oo/ opening envelope, modulated by the speech PCM's RMS. */
export function mouthAt(time) {
  if (time <= SPEECH_START || time >= SPEECH_END) return 0;
  for (let i = 1; i < visemes.length; i += 1) {
    if (time <= visemes[i].time) {
      const a = visemes[i - 1];
      const b = visemes[i];
      const shape = lerp(a.open, b.open, smooth((time - a.time) / (b.time - a.time)));
      if (!activeSpeechEnvelope) return shape;
      const position = (time - SPEECH_START) * activeSpeechEnvelopeRate;
      const index = Math.floor(position);
      const e0 = activeSpeechEnvelope[index] ?? 0;
      const e1 = activeSpeechEnvelope[index + 1] ?? e0;
      const amplitude = lerp(e0, e1, position - index);
      return shape * (0.22 + 0.78 * amplitude);
    }
  }
  return 0;
}

/** Additional lip-rounding channel if the scene supports a shaped mouth. */
export function mouthRoundAt(time) {
  if (time <= SPEECH_START || time >= SPEECH_END) return 0;
  for (let i = 1; i < visemes.length; i += 1) {
    if (time <= visemes[i].time) {
      const a = visemes[i - 1];
      const b = visemes[i];
      return lerp(a.round, b.round, smooth((time - a.time) / (b.time - a.time)));
    }
  }
  return 0;
}

function randomSource(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function valueAt(points, t) {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (t <= b[0]) return lerp(a[1], b[1], smooth((t - a[0]) / (b[0] - a[0])));
  }
  return points[points.length - 1][1];
}

function panGains(pan) {
  const angle = ((clamp(pan, -1, 1) + 1) / 2) * Math.PI / 2;
  return [Math.cos(angle), Math.sin(angle)];
}

function addMono(left, right, mono, start, sampleRate, pan = 0, gain = 1) {
  const begin = Math.round(start * sampleRate);
  const [gl, gr] = panGains(pan);
  for (let i = 0; i < mono.length; i += 1) {
    const at = begin + i;
    if (at >= 0 && at < left.length) {
      left[at] += mono[i] * gain * gl;
      right[at] += mono[i] * gain * gr;
    }
  }
}

function speechDuck(t) {
  const attack = smooth((t - (SPEECH_START - 0.22)) / 0.22);
  const release = 1 - smooth((t - SPEECH_END) / 0.46);
  return 1 - 0.53 * attack * release;
}

function pad(left, right, sr, note, start, length, gain, pan, phase) {
  const [gl, gr] = panGains(pan);
  const begin = Math.max(0, Math.floor(start * sr));
  const end = Math.min(left.length, Math.ceil((start + length) * sr));
  for (let i = begin; i < end; i += 1) {
    const t = i / sr - start;
    const env = smooth(t / 1.25) * smooth((length - t) / 1.7);
    const slow = 0.94 + 0.06 * Math.sin(TAU * 0.17 * t + phase);
    const theta = TAU * note * t;
    // A gently detuned fundamental and warm, quiet overtones: no sawtooth buzz.
    const tone = (Math.sin(theta + phase)
      + 0.32 * Math.sin(theta * 1.0014 + phase + 0.35)
      + 0.14 * Math.sin(theta * 2 + phase * 0.4)
      + 0.038 * Math.sin(theta * 3 + 0.3)) / 1.498;
    const sample = tone * env * gain * slow * speechDuck(i / sr);
    left[i] += sample * gl;
    right[i] += sample * gr;
  }
}

function bell(left, right, sr, frequency, start, gain, pan, length = 3.0) {
  const count = Math.ceil(length * sr);
  const mono = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const t = i / sr;
    const attack = smooth(t / 0.012);
    const fundamental = Math.sin(TAU * frequency * t) * Math.exp(-t / 1.1);
    const second = 0.25 * Math.sin(TAU * frequency * 2.01 * t + 0.3) * Math.exp(-t / 0.42);
    const third = 0.075 * Math.sin(TAU * frequency * 2.76 * t) * Math.exp(-t / 0.21);
    mono[i] = gain * attack * (fundamental + second + third)
      * smooth((length - t) / 0.30) * speechDuck(start + t);
  }
  addMono(left, right, mono, start, sr, pan);
  addMono(left, right, mono, start + 0.137, sr, -pan * 0.7, 0.12);
  addMono(left, right, mono, start + 0.293, sr, pan * 0.3, 0.065);
}

function bird(left, right, sr, start, pan, seed, gain = 0.014) {
  const rnd = randomSource(seed);
  const count = Math.ceil(0.78 * sr);
  const mono = new Float32Array(count);
  const f = 2200 + rnd() * 700;
  let phase = 0;
  // Three related notes with gaps and unequal lengths, rather than a siren.
  const calls = [
    { at: 0.00, len: 0.115, up: 730, down: 220, level: 0.72 },
    { at: 0.19, len: 0.145, up: 410, down: 690, level: 1.00 },
    { at: 0.43, len: 0.170, up: 900, down: 430, level: 0.63 },
  ];
  for (let i = 0; i < count; i += 1) {
    const t = i / sr;
    for (const call of calls) {
      const p = (t - call.at) / call.len;
      if (p < 0 || p > 1) continue;
      const frequency = f + call.up * Math.sin(p * Math.PI) - call.down * p
        + 45 * Math.sin(TAU * 32 * t);
      phase += TAU * frequency / sr;
      const env = Math.sin(Math.PI * p) ** 1.7;
      mono[i] += gain * call.level * env
        * (Math.sin(phase + 0.14 * Math.sin(phase * 0.48))
        + 0.055 * Math.sin(phase * 2.0));
    }
  }
  addMono(left, right, mono, start, sr, pan);
  addMono(left, right, mono, start + 0.081, sr, -pan * 0.3, 0.085);
}

function forest(left, right, sr, duration) {
  const rnd = randomSource(0x5EE7F013);
  let lowL = 0, lowR = 0, leafL = 0, leafR = 0;
  let pinkL = 0, pinkR = 0;
  const windA = 1 - Math.exp(-TAU * 480 / sr);
  const leafA = 1 - Math.exp(-TAU * 3600 / sr);
  for (let i = 0; i < left.length; i += 1) {
    const t = i / sr;
    const nl = rnd() * 2 - 1;
    const nr = rnd() * 2 - 1;
    lowL += windA * (nl - lowL);
    lowR += windA * (nr - lowR);
    leafL += leafA * (nl - leafL);
    leafR += leafA * (nr - leafR);
    pinkL = 0.994 * pinkL + 0.006 * nl;
    pinkR = 0.994 * pinkR + 0.006 * nr;
    const gust = 0.63 + 0.18 * Math.sin(TAU * 0.19 * t)
      + 0.11 * Math.sin(TAU * 0.071 * t + 1.3);
    const entry = smooth((t - 0.34) / 0.6) * (1 - smooth((t - 3.05) / 0.95));
    const rustlePulses = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(TAU * 2.2 * t + 0.7)) ** 2;
    const motion = entry * rustlePulses;
    const base = smooth(t / 0.75) * smooth((duration - t) / 1.0);
    const duck = speechDuck(t);
    left[i] += base * duck * (lowL * 0.030 * gust + pinkL * 0.027
      + (leafL - lowL) * (0.005 + 0.022 * motion));
    right[i] += base * duck * (lowR * 0.030 * gust + pinkR * 0.027
      + (leafR - lowR) * (0.005 + 0.021 * motion));
  }
  bird(left, right, sr, 1.15, -0.72, 231, 0.011);
  bird(left, right, sr, 3.68, 0.68, 619, 0.009);
  bird(left, right, sr, 8.62, -0.42, 911, 0.011);
  bird(left, right, sr, 10.89, 0.74, 731, 0.009);
}

// A constant-peak-gain bandpass resonator. Its center and width are continuously
// retuned along phonetic transitions, while its state remains continuous.
function resonator() {
  return { x1: 0, x2: 0, y1: 0, y2: 0, b0: 0, a1: 0, a2: 0 };
}

function tune(filter, center, bandwidth, sr) {
  const w = TAU * center / sr;
  const alpha = Math.sin(w) * bandwidth / (2 * center);
  const a0 = 1 + alpha;
  filter.b0 = alpha / a0;
  filter.a1 = -2 * Math.cos(w) / a0;
  filter.a2 = (1 - alpha) / a0;
}

function runFilter(f, x) {
  const y = f.b0 * (x - f.x2) - f.a1 * f.y1 - f.a2 * f.y2;
  f.x2 = f.x1;
  f.x1 = x;
  f.y2 = f.y1;
  f.y1 = y;
  return y;
}

/**
 * Experimental source-filter greeting retained for development comparisons.
 * Production createSoundtrack uses the mature meSpeak engine in speech.js;
 * this function is never selected as a fallback for a failed speech engine.
 */
export function synthesizeHello(sampleRate = 48000) {
  const duration = SPEECH_END - SPEECH_START;
  const length = Math.ceil(duration * sampleRate);
  const data = new Float32Array(length);
  const rnd = randomSource(0x48E110);
  const filters = [resonator(), resonator(), resonator(), resonator()];
  const keyframes = [
    // time, F1, F2, F3, F4, voicing, amplitude, breath
    [0.000, 570, 1720, 2550, 3550, 0.00, 0.00, 1.00],
    [0.035, 570, 1720, 2550, 3550, 0.00, 0.35, 1.00],
    [0.085, 570, 1720, 2550, 3550, 0.70, 0.72, 0.16],
    [0.125, 570, 1720, 2550, 3550, 1.00, 0.80, 0.025],
    [0.205, 550, 1660, 2550, 3550, 1.00, 0.76, 0.025],
    [0.255, 330, 1080, 2800, 3550, 1.00, 0.48, 0.018],
    [0.315, 330, 1080, 2800, 3550, 1.00, 0.52, 0.018],
    [0.370, 520,  900, 2500, 3450, 1.00, 1.00, 0.028],
    [0.500, 500,  860, 2490, 3450, 1.00, 1.00, 0.025],
    [0.670, 410,  760, 2450, 3400, 1.00, 0.92, 0.028],
    [0.790, 340,  690, 2400, 3350, 1.00, 0.74, 0.032],
    [0.860, 330,  680, 2400, 3350, 0.90, 0.30, 0.030],
    [0.900, 330,  680, 2400, 3350, 0.20, 0.00, 0.000],
  ];
  const pitch = [[0, 181], [0.16, 191], [0.29, 199], [0.39, 224],
    [0.53, 220], [0.69, 199], [0.82, 181], [0.90, 175]];
  let phase = 0;
  let frame = 1;
  let dc = 0;
  let lip = 0;
  let breathLow = 0;
  let peak = 0;
  const params = new Float64Array(7);
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    while (frame < keyframes.length - 1 && t > keyframes[frame][0]) frame += 1;
    const a = keyframes[frame - 1];
    const b = keyframes[frame];
    const p = smooth((t - a[0]) / (b[0] - a[0]));
    for (let j = 0; j < 7; j += 1) params[j] = lerp(a[j + 1], b[j + 1], p);
    const f0 = valueAt(pitch, t) * (1 + 0.003 * Math.sin(TAU * 5.3 * t));
    phase += f0 / sampleRate;
    if (phase >= 1) phase -= 1;
    // Smooth differentiated glottal pulse, with a slower opening and faster
    // closing phase. The quiet aspiration prevents a perfectly sterile tone.
    let glottis = 0;
    if (phase < 0.54) glottis = 0.63 * Math.sin(Math.PI * phase / 0.54);
    else if (phase < 0.76) glottis = -1.55 * Math.sin(Math.PI * (phase - 0.54) / 0.22);
    const noise = rnd() * 2 - 1;
    breathLow += 0.11 * (noise - breathLow);
    const breath = noise - breathLow;
    const source = glottis * params[4] + breath * params[6] * 1.5;
    if ((i & 15) === 0) {
      tune(filters[0], params[0], 90, sampleRate);
      tune(filters[1], params[1], 125, sampleRate);
      tune(filters[2], params[2], 170, sampleRate);
      tune(filters[3], params[3], 230, sampleRate);
    }
    const lateral = smooth((t - 0.225) / 0.027) * (1 - smooth((t - 0.313) / 0.035));
    const vowel = runFilter(filters[0], source) * 1.0
      + runFilter(filters[1], source) * (1.50 - 0.45 * lateral)
      + runFilter(filters[2], source) * (0.75 - 0.28 * lateral)
      + runFilter(filters[3], source) * 0.25;
    // Radiation/high-pass plus a very gentle top-end rolloff.
    dc += (1 - Math.exp(-TAU * 85 / sampleRate)) * (vowel - dc);
    const shaped = (vowel - dc) * params[5];
    lip += (1 - Math.exp(-TAU * 6500 / sampleRate)) * (shaped - lip);
    const sample = lip * smooth(t / 0.008) * smooth((duration - t) / 0.028);
    data[i] = sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  const normalize = peak > 0 ? 0.61 / peak : 1;
  for (let i = 0; i < data.length; i += 1) data[i] *= normalize;
  return data;
}

/**
 * Pure, Node-safe PCM mixer. Supply synthesized speechPCM explicitly, or call
 * async generateSoundtrackData() to obtain the production meSpeak greeting.
 */
export function generateSoundtrackSamples({
  sampleRate = 48000,
  duration = 14,
  speechPCM,
  speechMetadata,
  speechEnvelope,
  speechEnvelopeRate = 200,
} = {}) {
  if (!Number.isFinite(sampleRate) || sampleRate < 16000 || sampleRate > 192000) {
    throw new RangeError('sampleRate must be between 16000 and 192000 Hz');
  }
  if (!Number.isFinite(duration) || duration <= 0 || duration > 600) {
    throw new RangeError('duration must be greater than zero and at most 600 seconds');
  }
  sampleRate = Math.round(sampleRate);
  if (!(speechPCM instanceof Float32Array) || speechPCM.length === 0) {
    throw new Error('Speech PCM is required. Use await generateSoundtrackData() or provide synthesized speechPCM explicitly.');
  }
  for (const sample of speechPCM) if (!Number.isFinite(sample)) {
    throw new Error('Speech PCM contains an invalid sample.');
  }
  activeSpeechEnvelope = speechEnvelope ?? null;
  activeSpeechEnvelopeRate = speechEnvelopeRate;
  const length = Math.ceil(sampleRate * duration);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  forest(left, right, sampleRate, duration);

  // Dadd9 -> Gmaj9 -> Dadd9. Overlap keeps the woodland bed continuous.
  const chords = [
    { at: -0.7, len: 7.0, notes: [146.832, 220.000, 293.665, 369.994, 329.628] },
    { at:  3.9, len: 7.0, notes: [97.999, 246.942, 293.665, 369.994, 440.000] },
    { at:  8.0, len: 7.3, notes: [146.832, 220.000, 293.665, 329.628, 440.000] },
  ];
  for (let c = 0; c < chords.length; c += 1) {
    const chord = chords[c];
    chord.notes.forEach((frequency, n) => pad(left, right, sampleRate,
      frequency, chord.at, chord.len, n === 0 ? 0.032 : 0.022,
      [-0.58, 0.43, -0.22, 0.61, 0.03][n], c * 0.84 + n * 1.21));
  }
  [
    [0.55, 587.330, 0.030, -0.32], [2.05, 739.989, 0.022, 0.40],
    [3.85, 659.255, 0.022, -0.12], [5.15, 587.330, 0.016, 0.28],
    [8.22, 440.000, 0.023, -0.38], [9.65, 587.330, 0.025, 0.23],
    [11.05, 739.989, 0.022, -0.25], [12.35, 587.330, 0.020, 0.30],
  ].forEach(([at, frequency, gain, pan]) => bell(left, right, sampleRate, frequency, at, gain, pan));

  const hello = speechPCM;
  addMono(left, right, hello, SPEECH_START, sampleRate, 0, 1);
  // A small open-air reflection, well below the direct signal.
  addMono(left, right, hello, SPEECH_START + 0.039, sampleRate, -0.5, 0.027);
  addMono(left, right, hello, SPEECH_START + 0.061, sampleRate, 0.6, 0.019);

  let peak = 0;
  let sum = 0;
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const fade = smooth(t / 0.12) * smooth((duration - t) / 0.65);
    left[i] *= fade;
    right[i] *= fade;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const masterGain = peak > 0.89 ? 0.89 / peak : 1;
  for (let i = 0; i < length; i += 1) {
    left[i] *= masterGain;
    right[i] *= masterGain;
    sum += left[i] * left[i] + right[i] * right[i];
  }

  return {
    channels: [left, right],
    sampleRate,
    duration: length / sampleRate,
    speechStart: SPEECH_START,
    speechEnd: SPEECH_END,
    mouthAt,
    mouthRoundAt,
    visemes,
    metadata: {
      synthesis: 'Deterministic oscillators, filtered noise, and bundled meSpeak/eSpeak speech',
      spokenText: 'hello',
      speech: speechMetadata ?? { engine: 'Explicit caller-provided synthesized PCM' },
      stereo: true,
      peak: peak * masterGain,
      rms: Math.sqrt(sum / (length * 2)),
      masterGain,
      recommendedPlaybackGain: 1,
      containsExternalAssets: false,
    },
  };
}

/** Generate the production speech and mix it, without requiring browser APIs. */
export async function generateSoundtrackData(options = {}) {
  if (options.speechPCM) return generateSoundtrackSamples(options);
  const sampleRate = Math.round(options.sampleRate ?? 48000);
  const { synthesizeReliableHello } = await import('./speech.js');
  const speech = await synthesizeReliableHello({
    sampleRate,
    duration: SPEECH_END - SPEECH_START,
  });
  return generateSoundtrackSamples({
    ...options,
    sampleRate,
    speechPCM: speech.samples,
    speechMetadata: speech.metadata,
    speechEnvelope: speech.envelope,
    speechEnvelopeRate: speech.envelopeRate,
  });
}

/** Create a browser AudioBuffer without starting or resuming an AudioContext. */
export async function createSoundtrack(options = {}) {
  const result = await generateSoundtrackData(options);
  if (typeof AudioBuffer === 'undefined') {
    throw new Error('AudioBuffer is not available. In Node, use generateSoundtrackSamples().');
  }
  const buffer = new AudioBuffer({
    numberOfChannels: 2,
    length: result.channels[0].length,
    sampleRate: result.sampleRate,
  });
  buffer.copyToChannel(result.channels[0], 0);
  buffer.copyToChannel(result.channels[1], 1);
  const { channels, ...rest } = result;
  return { ...rest, buffer };
}

export default createSoundtrack;
