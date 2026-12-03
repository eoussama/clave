// The soundtrack: the music cut as the score says (sample-accurate, on the decoded audio, each splice
// a short crossfade ending on its downbeat), the intro lifted, the sound effects placed by their sync
// points and set against the music under them, then one gain toward YouTube's loudness (-14 LUFS).

import { Buffer } from "node:buffer";
import { spawn, spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import ffmpeg from "ffmpeg-static";

import { CROSSFADE, CUES, DURATION, EDIT, MUSIC, SOUNDS, toTrailer } from "../src/score.js";
import { decode } from "./audio.js";



const ROOT = resolve(import.meta.dirname, "..");
const RATE = 48000;

/**
 * Converts decibels to a gain.
 *
 * @param {number} db Decibels.
 * @returns {number} The gain.
 */
function gain(db) {
  return 10 ** (db / 20);
}

/**
 * Cuts the music: each part of the edit in turn, crossfading into the next over the moment before
 * its downbeat, so every downbeat stays where the score puts it.
 *
 * @returns {Promise<Float32Array>} The music, interleaved stereo, the trailer's length.
 */
async function music() {
  const source = await decode(join(ROOT, MUSIC.file), RATE, 2);
  const length = Math.round(DURATION * RATE);
  const out = new Float32Array(length * 2);
  const fade = Math.round(CROSSFADE * RATE);

  EDIT.forEach((part, i) => {
    const start = Math.round(toTrailer(part.from) * RATE);
    const from = Math.round(part.from * RATE);
    const count = Math.round((part.to - part.from) * RATE);

    for (let n = i === 0 ? 0 : -fade; n < count && start + n < length; n++) {
      const src = from + n;
      const dst = start + n;

      if (dst < 0 || src < 0 || src * 2 + 1 >= source.length) {
        continue;
      }

      // Equal power over the crossfade, before the downbeat.
      const p = n < 0 ? (n + fade) / fade : 1;
      const into = Math.sin((p * Math.PI) / 2);
      const away = Math.cos((p * Math.PI) / 2);

      for (let c = 0; c < 2; c++) {
        out[dst * 2 + c] = (n < 0 ? out[dst * 2 + c] * away : 0) + source[src * 2 + c] * into;
      }
    }
  });

  // The intro sits about 16 dB under the drums: lift it, back to its own level just before the drop.
  const drop = Math.round(CUES.drop * RATE);
  const ramp = Math.round(0.03 * RATE);

  for (let n = 0; n < drop; n++) {
    const p = Math.min(1, (drop - n) / ramp);
    const g = gain(MUSIC.introGain * p);

    out[n * 2] *= g;
    out[n * 2 + 1] *= g;
  }

  // The cut starts mid-arpeggio: a few milliseconds of fade so the first sample isn't a click. And it
  // fades out with the picture over the last half second.
  const head = Math.round(0.006 * RATE);
  const tail = Math.round(0.5 * RATE);

  for (let n = 0; n < head; n++) {
    out[n * 2] *= n / head;
    out[n * 2 + 1] *= n / head;
  }

  for (let n = length - tail; n < length; n++) {
    const g = Math.cos(((n - (length - tail)) / tail) * (Math.PI / 2));

    out[n * 2] *= g;
    out[n * 2 + 1] *= g;
  }

  return out;
}

/** Where a sound effect's loudest moment sits against the music under it, in dB (before its cue's own gain). */
const OVER_MUSIC = -3;

/** The music is taken as no quieter than this (dB RMS), so a sound over the near-silent break isn't raised to match it. */
const FLOOR = -30;

/** The most a sound effect is raised or lowered, in dB. */
const MOST = 24;

/** The window levels are measured over: 150 ms. */
const WINDOW = Math.round(0.15 * RATE);

/**
 * The RMS level of some stereo samples, in dB.
 *
 * @param {Float32Array} samples Interleaved stereo.
 * @param {number} from The first frame.
 * @param {number} count How many frames.
 * @returns {number} The level.
 */
function rms(samples, from, count) {
  let sum = 0;
  let n = 0;

  for (let i = Math.max(0, from); i < from + count && i * 2 + 1 < samples.length; i++, n++) {
    sum += samples[i * 2] ** 2 + samples[i * 2 + 1] ** 2;
  }

  return 10 * Math.log10(sum / (2 * Math.max(1, n)) + 1e-12);
}

/**
 * Where a sound is loudest: the 150 ms of it with the most energy.
 *
 * @param {Float32Array} samples Interleaved stereo.
 * @returns {{ at: number, level: number }} Its first frame, and its level in dB.
 */
function loudest(samples) {
  const frames = samples.length / 2;
  const step = Math.round(0.01 * RATE);
  const count = Math.min(WINDOW, frames);
  let best = { at: 0, level: -Infinity };

  for (let at = 0; at + count <= frames; at += step) {
    const level = rms(samples, at, count);

    if (level > best.level) {
      best = { at, level };
    }
  }

  return best;
}

/**
 * Lays the sound effects over the music. Each is set against the music under it: its loudest
 * 150 ms lands `OVER_MUSIC` dB from the music there (taken as no quieter than `FLOOR`), plus its cue's
 * own gain. So a click is as clear over the drums as over the quiet intro, and a build into the
 * break is measured where it peaks, not on its tail.
 *
 * @param {Float32Array} mix The music, interleaved stereo.
 * @param {Array<{ sound: string, at: number, gain: number }>} cues Where each plays.
 * @param {Float32Array} bed The music alone, to measure against.
 * @returns {Promise<Array<number>>} The gain each cue was given, in dB.
 */
async function effects(mix, cues, bed) {
  const cache = new Map();
  const gains = [];

  for (const cue of cues) {
    if (!cache.has(cue.sound)) {
      const samples = await decode(join(ROOT, `audio/sfx/${cue.sound}.wav`), RATE, 2);

      cache.set(cue.sound, { samples, peak: loudest(samples) });
    }

    const { samples, peak } = cache.get(cue.sound);
    const start = Math.round(cue.at * RATE) - Math.round(SOUNDS[cue.sound].sync * RATE);
    const under = Math.max(FLOOR, rms(bed, start + peak.at, Math.min(WINDOW, samples.length / 2)));
    const db = Math.max(-MOST, Math.min(MOST, OVER_MUSIC + cue.gain - (peak.level - under)));
    const g = gain(db);

    gains.push(db);

    for (let n = Math.max(0, -start); n < samples.length / 2; n++) {
      const dst = start + n;

      if (dst * 2 + 1 >= mix.length) {
        break;
      }

      mix[dst * 2] += samples[n * 2] * g;
      mix[dst * 2 + 1] += samples[n * 2 + 1] * g;
    }
  }

  return gains;
}

/**
 * Runs ffmpeg on raw stereo samples.
 *
 * @param {Float32Array} samples Interleaved stereo.
 * @param {Array<string>} args What to do with them, after the input.
 * @returns {Promise<string>} What ffmpeg printed.
 */
async function run(samples, args) {
  const child = spawn(ffmpeg, ["-hide_banner", "-f", "f32le", "-ar", String(RATE), "-ac", "2", "-i", "-", ...args]);
  let log = "";

  child.stderr.on("data", (chunk) => {
    log += chunk;
  });
  child.stdin.end(Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));

  await new Promise((done, fail) => child.on("close", code => (code === 0 ? done() : fail(new Error(log)))));

  return log;
}

/**
 * Makes the soundtrack: the music, the sound effects over it, then one gain for the whole to -14 LUFS
 * and a fast limiter (on the audio oversampled four times, so it catches true peaks) holding the peaks
 * under -1.5 dB. The gain keeps the intro as far under the drop as it's written, and the limiter only
 * trims the hits (a loudness normalizer would ride the whole).
 *
 * @param {Array<{ sound: string, at: number, gain: number }>} cues The sound effects.
 * @param {string} out Where to write it (WAV, 48 kHz, 24-bit).
 * @returns {Promise<{ gains: Array<number>, master: number }>} Each sound effect's gain, and the whole's, in dB.
 */
export async function mix(cues, out) {
  const bed = await music();
  const all = Float32Array.from(bed);
  const gains = await effects(all, cues, bed);
  const measured = await run(all, ["-af", "loudnorm=I=-14:TP=-1.5:print_format=json", "-f", "null", "-"]);
  const stats = JSON.parse(measured.slice(measured.lastIndexOf("{"), measured.lastIndexOf("}") + 1));
  const master = -14 - Number(stats.input_i);
  const ceiling = 10 ** (-1.8 / 20);

  await run(all, ["-af", `volume=${master.toFixed(2)}dB,aresample=${RATE * 4},alimiter=limit=${ceiling.toFixed(4)}:attack=2:release=80:level=disabled,aresample=${RATE}`, "-c:a", "pcm_s24le", "-y", out]);

  return { gains, master };
}

/**
 * Writes the music alone (for `pnpm beats` to check the cut).
 *
 * @param {string} out Where (WAV).
 * @returns {Promise<void>} Once written.
 */
export async function writeMusic(out) {
  await run(await music(), ["-c:a", "pcm_s24le", "-y", out]);
}

/**
 * Measures a file's loudness.
 *
 * @param {string} file The file.
 * @returns {string} The integrated loudness and true peak, as ffmpeg's ebur128 reports them.
 */
export function loudness(file) {
  const result = spawnSync(ffmpeg, ["-hide_banner", "-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" });
  const summary = result.stderr.slice(result.stderr.lastIndexOf("Summary:"));

  return summary.replaceAll(/\s+/g, " ").trim();
}
