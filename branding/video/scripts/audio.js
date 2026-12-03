import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import ffmpeg from "ffmpeg-static";



/**
 * Decodes an audio file to 32-bit float samples.
 *
 * @param {string} file The audio file.
 * @param {number} rate The sample rate to decode at.
 * @param {number} channels 1 for mono, 2 for interleaved stereo.
 * @returns {Promise<Float32Array>} The samples.
 */
export async function decode(file, rate, channels = 1) {
  const chunks = [];
  const child = spawn(ffmpeg, ["-v", "error", "-i", file, "-ac", String(channels), "-ar", String(rate), "-f", "f32le", "-"]);

  child.stdout.on("data", chunk => chunks.push(chunk));

  await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", code => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`))));
  });

  const buffer = Buffer.concat(chunks);

  return new Float32Array(buffer.buffer, buffer.byteOffset, Math.floor(buffer.byteLength / 4));
}

/**
 * An in-place radix-2 FFT.
 *
 * @param {Float64Array} re The real parts.
 * @param {Float64Array} im The imaginary parts.
 */
function fft(re, im) {
  const n = re.length;

  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;

    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }

    j ^= bit;

    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }

  for (let size = 2; size <= n; size <<= 1) {
    const angle = (-2 * Math.PI) / size;

    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const wr = Math.cos(angle * k);
        const wi = Math.sin(angle * k);
        const a = start + k;
        const b = a + size / 2;
        const tr = re[b] * wr - im[b] * wi;
        const ti = re[b] * wi + im[b] * wr;

        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
}

/**
 * Measures a track: its onset strength, loudness, brightness and bass, frame by frame.
 *
 * @param {Float32Array} samples Mono samples.
 * @param {number} rate Their sample rate.
 * @returns {{ hop: number, onset: Float64Array, rms: Float64Array, centroid: Float64Array, bass: Float64Array }} The measures, one per hop.
 */
export function features(samples, rate) {
  const size = 1024;
  const hop = 256;
  const frames = Math.floor((samples.length - size) / hop);
  const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const onset = new Float64Array(frames);
  const rms = new Float64Array(frames);
  const centroid = new Float64Array(frames);
  const bass = new Float64Array(frames);
  const bassBin = Math.round((150 * size) / rate);
  let previous = new Float64Array(size / 2);

  for (let f = 0; f < frames; f++) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    let energy = 0;

    for (let i = 0; i < size; i++) {
      const sample = samples[f * hop + i];

      re[i] = sample * window[i];
      energy += sample * sample;
    }

    fft(re, im);

    const magnitude = new Float64Array(size / 2);
    let flux = 0;
    let weighted = 0;
    let total = 0;
    let low = 0;

    for (let k = 1; k < size / 2; k++) {
      const value = Math.log1p(1000 * Math.hypot(re[k], im[k]));

      magnitude[k] = value;
      flux += Math.max(0, value - previous[k]);
      weighted += k * value;
      total += value;

      if (k <= bassBin) {
        low += Math.max(0, value - previous[k]);
      }
    }

    previous = magnitude;
    onset[f] = flux;
    rms[f] = Math.sqrt(energy / size);
    centroid[f] = total > 0 ? ((weighted / total) * rate) / size : 0;
    bass[f] = low;
  }

  return { hop: hop / rate, onset, rms, centroid, bass };
}

/**
 * Removes the slow trend from an onset curve and keeps what rises above it.
 *
 * @param {Float64Array} onset The onset strength.
 * @param {number} span How many frames the trend is taken over.
 * @returns {Float64Array} The onset peaks, normalized.
 */
export function normalizeOnset(onset, span = 40) {
  const out = new Float64Array(onset.length);
  let sum = 0;

  for (let i = 0; i < onset.length; i++) {
    sum += onset[i];

    if (i >= span) {
      sum -= onset[i - span];
    }

    out[i] = Math.max(0, onset[i] - sum / Math.min(i + 1, span));
  }

  const mean = out.reduce((a, b) => a + b, 0) / out.length;
  const deviation = Math.sqrt(out.reduce((a, b) => a + (b - mean) ** 2, 0) / out.length) || 1;

  return out.map(value => value / deviation);
}

/**
 * Estimates the tempo by autocorrelating the onset curve, favoring tempos near 115 BPM.
 *
 * @param {Float64Array} onset The normalized onset strength.
 * @param {number} hop Seconds per frame.
 * @returns {{ bpm: number, confidence: number }} The tempo, and how clearly it stands out.
 */
export function tempo(onset, hop) {
  let best = { bpm: 0, score: -Infinity };
  const scores = [];

  for (let bpm = 60; bpm <= 190; bpm += 0.25) {
    const lag = 60 / bpm / hop;
    const lo = Math.floor(lag);
    const t = lag - lo;
    let sum = 0;

    for (let i = lo + 1; i < onset.length; i++) {
      sum += onset[i] * ((1 - t) * onset[i - lo] + t * onset[i - lo - 1]);
    }

    const prior = Math.exp(-0.5 * (Math.log2(bpm / 115) / 0.9) ** 2);
    const score = (sum / onset.length) * prior;

    scores.push(score);

    if (score > best.score) {
      best = { bpm, score };
    }
  }

  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;

  return { bpm: best.bpm, confidence: best.score / mean };
}

/**
 * Tracks the beats with dynamic programming (after Ellis, 2007).
 *
 * @param {Float64Array} onset The normalized onset strength.
 * @param {number} hop Seconds per frame.
 * @param {number} bpm The tempo.
 * @returns {Array<number>} The beat times, in seconds.
 */
export function trackBeats(onset, hop, bpm) {
  const period = 60 / bpm / hop;
  const tightness = 400;
  const score = new Float64Array(onset.length);
  const back = new Int32Array(onset.length).fill(-1);

  for (let i = 0; i < onset.length; i++) {
    let best = 0;
    let from = -1;

    for (let j = Math.round(i - 2 * period); j <= Math.round(i - period / 2); j++) {
      if (j < 0) {
        continue;
      }

      const value = score[j] - tightness * Math.log((i - j) / period) ** 2;

      if (value > best || from === -1) {
        best = value;
        from = j;
      }
    }

    score[i] = onset[i] + (from === -1 ? 0 : best);
    back[i] = from;
  }

  // Start from the best-scoring frame within the last beat period.
  let last = onset.length - 1;

  for (let i = Math.max(0, onset.length - Math.round(period)); i < onset.length; i++) {
    if (score[i] > score[last]) {
      last = i;
    }
  }

  const beats = [];

  for (let i = last; i >= 0; i = back[i]) {
    beats.unshift(i * hop);
  }

  return beats;
}
