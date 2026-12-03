// The beat map: `pnpm beats` measures the track's beat grids (the numbers in src/score.js), checks
// them against the cut music (the grid must run on across each splice), and prints every bar of the
// trailer with its time, for placing shots.
//
// Onsets are found by spectral flux, which stamps a hit a little before or after it really lands;
// that offset is measured first on a synthetic click track with known times.

import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import process from "node:process";

import { bar, BAR, CUES, EDIT, intro, MUSIC, toTrailer } from "../src/score.js";
import { decode, features, normalizeOnset } from "./audio.js";
import { writeMusic } from "./mix.js";



/**
 * Prints a line.
 *
 * @param {string} line The line.
 */
function log(line = "") {
  process.stdout.write(`${line}\n`);
}

const ROOT = resolve(import.meta.dirname, "..");
const RATE = 22050;

/**
 * The onset strength of some samples, with its frame duration.
 *
 * @param {Float32Array} samples Mono samples at `RATE`.
 * @returns {{ onset: Float64Array, hop: number, bass: Float64Array }} The onset curve (and its low band).
 */
function onsets(samples) {
  const f = features(samples, RATE);

  return { onset: normalizeOnset(f.onset, 20), hop: f.hop, bass: normalizeOnset(f.bass, 20) };
}

/**
 * The strongest onset near a time, to a fraction of a frame.
 *
 * @param {{ onset: Float64Array, hop: number }} o The onsets.
 * @param {number} t Where to look.
 * @param {number} window How far either side, in seconds.
 * @returns {{ t: number, strength: number }} The onset.
 */
function peakNear(o, t, window = 0.06) {
  const a = Math.max(1, Math.round((t - window) / o.hop));
  const b = Math.min(o.onset.length - 2, Math.round((t + window) / o.hop));
  let m = a;

  for (let i = a; i <= b; i++) {
    if (o.onset[i] > o.onset[m]) {
      m = i;
    }
  }

  const [y0, y1, y2] = [o.onset[m - 1], o.onset[m], o.onset[m + 1]];
  const shift = (y0 - y2) / (2 * (y0 - 2 * y1 + y2));

  return { t: (m + (Number.isFinite(shift) ? shift : 0)) * o.hop, strength: y1 };
}

/**
 * Fits a straight beat grid to the onsets near a guess.
 *
 * @param {{ onset: Float64Array, hop: number }} o The onsets.
 * @param {number} start The first beat, roughly.
 * @param {number} period The beat, roughly.
 * @param {number} count How many beats.
 * @returns {{ start: number, period: number, error: number, worst: number }} The grid, and how far the onsets stray from it (RMS and worst, in seconds).
 */
function fit(o, start, period, count) {
  let grid = { start, period };
  let residuals = [];

  for (let pass = 0; pass < 4; pass++) {
    const points = [];

    for (let i = 0; i < count; i++) {
      const peak = peakNear(o, grid.start + i * grid.period);

      if (peak.strength > 2) {
        points.push([i, peak.t]);
      }
    }

    const n = points.length;
    const [sx, sy, sxx, sxy] = points.reduce(([a, b, c, d], [i, t]) => [a + i, b + t, c + i * i, d + i * t], [0, 0, 0, 0]);
    const p = (n * sxy - sx * sy) / (n * sxx - sx * sx);

    grid = { start: (sy - p * sx) / n, period: p };
    residuals = points.map(([i, t]) => t - (grid.start + i * grid.period));
  }

  return {
    ...grid,
    error: Math.sqrt(residuals.reduce((a, r) => a + r * r, 0) / residuals.length),
    worst: Math.max(...residuals.map(Math.abs)),
  };
}

/**
 * How early (negative) or late the onset detector stamps a hit: clicks and kicks at known times.
 *
 * @returns {number} The bias, in seconds.
 */
function calibrate() {
  const samples = new Float32Array(RATE * 12);
  const times = Array.from({ length: 20 }, (_, i) => 0.5 + i * 0.55);
  let seed = 1;
  const noise = () => {
    seed = (seed * 16807) % 2147483647;

    return seed / 2147483647 - 0.5;
  };

  for (let i = 0; i < samples.length; i++) {
    samples[i] = noise() * 0.002;
  }

  times.forEach((t, k) => {
    const at = Math.round(t * RATE);

    for (let n = 0; n < RATE * 0.12; n++) {
      const s = n / RATE;
      // Alternately a kick (a falling sine) and a snare-like burst of noise.
      const kick = Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-s * 30)) * s) * Math.exp(-s * 18) * Math.min(1, s / 0.002);
      const snare = noise() * 1.6 * Math.exp(-s * 40) * Math.min(1, s / 0.001);

      samples[at + n] += k % 2 === 0 ? kick * 0.8 : snare;
    }
  });

  const o = onsets(samples);
  const offsets = times.map(t => peakNear(o, t).t - t);

  return offsets.reduce((a, b) => a + b, 0) / offsets.length;
}

/**
 * Where the drums really hit against the fitted main grid: the track's high band (hats, snare, the
 * kick's click), its energy averaged over every beat of the main section in 1 ms steps, and the
 * steepest rise of that average.
 *
 * @returns {Promise<number>} How far after the grid the hits land, in seconds.
 */
async function transients() {
  const rate = 44100;
  // Two high-pass stages at 4 kHz.
  const w = (2 * Math.PI * 4000) / rate;
  const alpha = Math.sin(w) / (2 * Math.SQRT1_2);
  const cos = Math.cos(w);
  const [b0, b1, b2, a0, a1, a2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  let high = await decode(join(ROOT, MUSIC.file), rate);

  for (let stage = 0; stage < 2; stage++) {
    const out = new Float32Array(high.length);
    let [x1, x2, y1, y2] = [0, 0, 0, 0];

    for (let i = 0; i < high.length; i++) {
      const y = (b0 * high[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;

      [x2, x1, y2, y1] = [x1, high[i], y1, y];
      out[i] = y;
    }

    high = out;
  }

  const ms = Math.round(rate / 1000);
  const profile = new Float64Array(160);

  for (let beat = 0; beat < 64; beat++) {
    const center = Math.round((MUSIC.main.start + beat * MUSIC.main.period) * rate);

    for (let k = 0; k < 160; k++) {
      for (let j = 0; j < ms; j++) {
        profile[k] += high[center + (k - 60) * ms + j] ** 2;
      }
    }
  }

  const db = [...profile].map(e => 10 * Math.log10(e + 1e-12));
  let steepest = 3;

  for (let k = 3; k < db.length; k++) {
    if (db[k] - db[k - 3] > db[steepest] - db[steepest - 3]) {
      steepest = k;
    }
  }

  return (steepest - 60 - 1.5) / 1000;
}

const bias = calibrate();
const late = await transients();

log(`Onset detector, on clicks at known times: stamps hits ${(-bias * 1000).toFixed(1)} ms early.`);
log(`On the track itself, the drums hit ${(late * 1000).toFixed(1)} ms after the fitted grid. MUSIC.offset in src/score.js: ${(MUSIC.offset * 1000).toFixed(1)} ms.`);
log("");

// The source's grids.
const source = onsets(await decode(join(ROOT, MUSIC.file), RATE));
const introGrid = fit(source, MUSIC.intro.start, MUSIC.intro.period, 31);
const mainGrid = fit(source, MUSIC.main.start, MUSIC.main.period, 64);

log("Source grids (fitted on onsets; score.js values in brackets):");
log(`  intro: first beat ${introGrid.start.toFixed(4)} s [${MUSIC.intro.start}], beat ${introGrid.period.toFixed(5)} s = ${(60 / introGrid.period).toFixed(2)} BPM [${MUSIC.intro.period}], RMS ${(introGrid.error * 1000).toFixed(1)} ms`);
log(`  main:  drop ${mainGrid.start.toFixed(4)} s [${MUSIC.main.start}], beat ${mainGrid.period.toFixed(5)} s = ${(60 / mainGrid.period).toFixed(2)} BPM [${MUSIC.main.period}], RMS ${(mainGrid.error * 1000).toFixed(1)} ms\n`);

// The cut: the main grid must run on, unbroken, from the drop through the splice to the closing chord.
await mkdir(join(ROOT, ".render"), { recursive: true });

const cutFile = join(ROOT, ".render/music.wav");

await writeMusic(cutFile);

const cut = onsets(await decode(cutFile, RATE));
const beats = Math.round((CUES.end - CUES.drop) / MUSIC.main.period);
const cutGrid = fit(cut, CUES.drop - MUSIC.offset, MUSIC.main.period, beats);

log(`The cut (${EDIT.length} parts, splice at ${toTrailer(EDIT[1].from).toFixed(3)} s): one grid from the drop to the end chord fits ${beats} beats with RMS ${(cutGrid.error * 1000).toFixed(1)} ms, worst ${(cutGrid.worst * 1000).toFixed(1)} ms; drop at ${cutGrid.start.toFixed(4)} s [score ${(CUES.drop - MUSIC.offset).toFixed(4)}].\n`);

// The beat map.
log("Beat map (trailer seconds):");
log(`  intro (107 BPM, beat ${MUSIC.intro.period.toFixed(3)} s): bar 1 ${intro(1).toFixed(3)}, bar 2 ${intro(2).toFixed(3)}, bar 3 ${intro(3).toFixed(3)}, bar 4 ${intro(4).toFixed(3)} (3 beats)`);
log(`  break: ${CUES.break.toFixed(3)} (3 beats at the main tempo)`);
log(`  main (102 BPM, beat ${MUSIC.main.period.toFixed(3)} s, bar ${BAR.main.toFixed(3)} s):`);

const names = ["A1 (C)", "A2 (C)", "A3 (F)", "fill (C)", "B1 (C, melody)", "B2 (C)", "B3 (F)", "B4 (F)", "B5 (Am)", "B6 (F)", "B7 (C)", "fill (C)", "outro chord (C)"];

for (let n = 1; n <= 13; n++) {
  const beatsOf = [1, 2, 3, 4].map(b => bar(n, b).toFixed(3)).join("  ");

  log(`    bar ${String(n).padStart(2)}  ${names[n - 1].padEnd(16)} ${n === 13 ? bar(13).toFixed(3) : beatsOf}`);
}
