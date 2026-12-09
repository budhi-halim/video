/**
 * Offline, exportable speech synthesis.
 *
 * meSpeak/eSpeak is GNU GPL software by its respective authors. The application
 * distribution retains that dependency's source and notices. These JSON modules
 * are bundled pronunciation/formant data, not remotely fetched voice recordings.
 * No browser speechSynthesis, AudioContext playback or hosted TTS is used here.
 */
import meSpeak from 'mespeak';
import config from 'mespeak/src/mespeak_config.json' with { type: 'json' };
import english from 'mespeak/voices/en/en-us.json' with { type: 'json' };

let initialized = false;
const cache = new Map();

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (n) => { n = clamp(n); return n * n * (3 - 2 * n); };
const sinc = (x) => Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);

function initialize() {
  if (initialized) return;
  meSpeak.loadConfig(config);
  meSpeak.loadVoice(english);
  if (!meSpeak.isConfigLoaded() || !meSpeak.isVoiceLoaded('en/en-us')) {
    throw new Error('The bundled meSpeak English speech engine did not initialize.');
  }
  initialized = true;
}

/** Decode the actual PCM WAV returned by eSpeak; reject invalid/silent output. */
function decodeWave(input) {
  if (!input || input.length < 44) throw new Error('meSpeak returned no speech WAV.');
  const bytes = Uint8Array.from(input);
  const data = new DataView(bytes.buffer);
  const tag = (at) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('meSpeak returned an invalid WAV header.');
  let format;
  let samples;
  for (let pos = 12; pos + 8 <= bytes.length;) {
    const name = tag(pos);
    const size = data.getUint32(pos + 4, true);
    if (pos + 8 + size > bytes.length) throw new Error('meSpeak returned a truncated WAV chunk.');
    if (name === 'fmt ') {
      format = {
        codec: data.getUint16(pos + 8, true),
        channels: data.getUint16(pos + 10, true),
        sampleRate: data.getUint32(pos + 12, true),
        bits: data.getUint16(pos + 22, true),
      };
    }
    if (name === 'data') {
      if (!format || format.codec !== 1 || format.bits !== 16 || format.channels !== 1) {
        throw new Error('Expected mono 16-bit PCM from meSpeak.');
      }
      samples = new Float32Array(size / 2);
      for (let i = 0; i < samples.length; i += 1) samples[i] = data.getInt16(pos + 8 + i * 2, true) / 32768;
      break;
    }
    pos += 8 + size + (size % 2);
  }
  if (!samples || !format.sampleRate) throw new Error('No PCM samples were present in the meSpeak WAV.');
  return { samples, sampleRate: format.sampleRate };
}

function fitSpeech(source, sourceRate, sampleRate, duration) {
  let peak = 0;
  for (const value of source) peak = Math.max(peak, Math.abs(value));
  if (!Number.isFinite(peak) || peak < 0.01) throw new Error('meSpeak produced silent or invalid speech.');
  const threshold = Math.max(0.0009, peak * 0.0035);
  let first = 0;
  let last = source.length - 1;
  while (first < source.length && Math.abs(source[first]) < threshold) first += 1;
  while (last > first && Math.abs(source[last]) < threshold) last -= 1;
  // Keep low-amplitude /h/ and word-end detail while removing sentence silence.
  const lead = Math.round(sourceRate * 0.012);
  const tail = Math.round(sourceRate * 0.018);
  first = Math.max(0, first - lead);
  last = Math.min(source.length - 1, last + tail);
  const count = last - first + 1;
  const trimmedDuration = count / sourceRate;
  const length = Math.round(sampleRate * duration);
  const samples = new Float32Array(length);
  const step = (count - 1) / Math.max(1, length - 1);
  const cutoff = Math.min(1, 1 / step);
  const radius = Math.ceil(8 / cutoff);
  let dc = 0;
  let lowpass = 0;
  let outputPeak = 0;
  const highA = 1 - Math.exp(-2 * Math.PI * 70 / sampleRate);
  const lowA = 1 - Math.exp(-2 * Math.PI * Math.min(7200, sampleRate * 0.42) / sampleRate);
  for (let i = 0; i < length; i += 1) {
    const pos = first + i * step;
    const middle = Math.floor(pos);
    let sum = 0;
    let weight = 0;
    // Windowed-sinc reconstruction retains the consonants when converting the
    // engine's 22.05 kHz PCM to the film's 48 kHz output.
    for (let tap = middle - radius + 1; tap <= middle + radius; tap += 1) {
      if (tap < first || tap > last) continue;
      const distance = (pos - tap) * cutoff;
      if (Math.abs(distance) >= 8) continue;
      const w = sinc(distance) * sinc(distance / 8);
      sum += source[tap] * w;
      weight += w;
    }
    const sample = weight ? sum / weight : 0;
    dc += highA * (sample - dc);
    lowpass += lowA * (sample - dc - lowpass);
    const t = i / sampleRate;
    samples[i] = lowpass * smooth(t / 0.006) * smooth((duration - t) / 0.016);
    outputPeak = Math.max(outputPeak, Math.abs(samples[i]));
  }
  if (outputPeak < 0.001) throw new Error('Speech resampling unexpectedly produced silence.');
  const gain = 0.61 / outputPeak;
  for (let i = 0; i < samples.length; i += 1) samples[i] *= gain;

  // 200 Hz RMS envelope for animation; this follows the generated signal.
  const envelopeRate = 200;
  const envelope = new Float32Array(Math.ceil(duration * envelopeRate) + 1);
  const halfWindow = Math.round(sampleRate * 0.010);
  let envelopePeak = 0;
  for (let n = 0; n < envelope.length; n += 1) {
    const center = Math.round(n * sampleRate / envelopeRate);
    const from = Math.max(0, center - halfWindow);
    const to = Math.min(samples.length, center + halfWindow);
    let power = 0;
    for (let i = from; i < to; i += 1) power += samples[i] * samples[i];
    envelope[n] = to > from ? Math.sqrt(power / (to - from)) : 0;
    envelopePeak = Math.max(envelopePeak, envelope[n]);
  }
  if (envelopePeak > 0) for (let i = 0; i < envelope.length; i += 1) {
    envelope[i] = Math.sqrt(clamp(envelope[i] / envelopePeak));
  }
  return {
    samples,
    envelope,
    envelopeRate,
    trimmedDuration,
    sourceStart: first / sourceRate,
    sourceEnd: (last + 1) / sourceRate,
    duration,
  };
}

/** Synthesize the exact greeting; initialization or waveform failures throw. */
export async function synthesizeReliableHello({ sampleRate = 48000, duration = 0.9 } = {}) {
  const key = `${sampleRate}:${duration}`;
  if (cache.has(key)) return cache.get(key);
  initialize();
  const options = { rawdata: 'array', pitch: 64, speed: 92, amplitude: 100, nostop: true };
  const wav = meSpeak.speak('Hello!', options);
  const decoded = decodeWave(wav);
  const fitted = fitSpeech(decoded.samples, decoded.sampleRate, sampleRate, duration);
  if (Math.abs(fitted.trimmedDuration / duration - 1) > 0.12) {
    throw new Error(`Unexpected meSpeak word timing (${fitted.trimmedDuration.toFixed(3)}s); refusing to distort the greeting.`);
  }
  const result = {
    samples: fitted.samples,
    envelope: fitted.envelope,
    envelopeRate: fitted.envelopeRate,
    metadata: {
      engine: 'meSpeak 2.0.2 / eSpeak',
      text: 'Hello!',
      voice: 'en/en-us',
      pitch: options.pitch,
      speed: options.speed,
      sourceSampleRate: decoded.sampleRate,
      sourceDuration: decoded.samples.length / decoded.sampleRate,
      trimmedDuration: fitted.trimmedDuration,
      outputDuration: fitted.duration,
      timingScale: duration / fitted.trimmedDuration,
      outputSampleRate: sampleRate,
      decodedWaveVerified: true,
      externalService: false,
      browserSpeechSynthesis: false,
    },
  };
  cache.set(key, result);
  return result;
}
