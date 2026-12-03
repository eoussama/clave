// The soundtrack: the music cut as the score says (sample-accurate, on the decoded audio, each splice
// a short crossfade ending on its downbeat), the intro lifted, the sound effects placed by their sync
// points, then brought to YouTube's loudness (-14 LUFS, true peak under -1 dB).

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

/** Where a sound effect sits against the music under it, in dB (before its cue's own gain). */
const OVER_MUSIC = -3;

/** The most a sound effect is raised or lowered to get there, in dB. */
const MOST = 24;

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
 * Lays the sound effects over the music. Each is set against the music under it: its body (from its
 * sync point, up to a quarter second) lands `OVER_MUSIC` dB from the music there, plus its cue's own
 * gain. So a click is as clear over the drums as over the quiet intro.
 *
 * @param {Float32Array} mix The music, interleaved stereo.
 * @param {Array<{ sound: string, at: number, gain: number }>} cues Where each plays.
 * @param {Float32Array} bed The music alone, to measure against.
 * @returns {Promise<void>} Once laid.
 */
async function effects(mix, cues, bed) {
  const cache = new Map();

  for (const cue of cues) {
    if (!cache.has(cue.sound)) {
      cache.set(cue.sound, await decode(join(ROOT, `audio/sfx/${cue.sound}.wav`), RATE, 2));
    }

    const samples = cache.get(cue.sound);
    const sync = Math.round(SOUNDS[cue.sound].sync * RATE);
    const start = Math.round(cue.at * RATE) - sync;
    const body = Math.max(1, Math.min(Math.round(0.25 * RATE), samples.length / 2 - sync));
    const level = rms(samples, sync, body) - rms(bed, start + sync, body);
    const g = gain(Math.max(-MOST, Math.min(MOST, OVER_MUSIC + cue.gain - level)));

    for (let n = Math.max(0, -start); n < samples.length / 2; n++) {
      const dst = start + n;

      if (dst * 2 + 1 >= mix.length) {
        break;
      }

      mix[dst * 2] += samples[n * 2] * g;
      mix[dst * 2 + 1] += samples[n * 2 + 1] * g;
    }
  }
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
 * Makes the soundtrack.
 *
 * @param {Array<{ sound: string, at: number, gain: number }>} cues The sound effects.
 * @param {string} out Where to write it (WAV, 48 kHz, 24-bit).
 * @returns {Promise<{ music: Float32Array }>} The music alone, for checks.
 */
export async function mix(cues, out) {
  const bed = await music();
  const all = Float32Array.from(bed);

  await effects(all, cues, bed);

  // Two passes: measure, then bring it to -14 LUFS without squashing it.
  const target = "I=-14:TP=-1.5:LRA=11";
  const measured = await run(all, ["-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"]);
  const stats = JSON.parse(measured.slice(measured.lastIndexOf("{"), measured.lastIndexOf("}") + 1));

  await run(all, [
    "-af",
    `loudnorm=${target}:measured_I=${stats.input_i}:measured_TP=${stats.input_tp}:measured_LRA=${stats.input_lra}:measured_thresh=${stats.input_thresh}:offset=${stats.target_offset}:linear=true,aresample=${RATE}`,
    "-c:a",
    "pcm_s24le",
    "-y",
    out,
  ]);

  return { music: bed };
}

/**
 * How each sound effect stands over the music: its level (RMS, in dB) over the 150 ms from its sync
 * point, against the music's in the same window. Under about -10 dB, it's lost in the music.
 *
 * @param {Array<{ sound: string, at: number, gain: number }>} cues The sound effects.
 * @returns {Promise<Array<{ sound: string, at: number, over: number }>>} Each cue, and how far over the music it is, in dB.
 */
export async function audibility(cues) {
  const bed = await music();
  const level = (samples, from, count) => {
    let sum = 0;

    for (let n = Math.max(0, from); n < from + count && n * 2 + 1 < samples.length; n++) {
      sum += samples[n * 2] ** 2 + samples[n * 2 + 1] ** 2;
    }

    return 10 * Math.log10(sum / (2 * count) + 1e-12);
  };
  const window = Math.round(0.15 * RATE);
  const results = [];

  for (const cue of cues) {
    const alone = new Float32Array(bed.length);

    await effects(alone, [cue], bed);

    const from = Math.round(cue.at * RATE);

    results.push({ sound: cue.sound, at: cue.at, over: level(alone, from, window) - level(bed, from, window) });
  }

  return results;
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
