// Checks that every frame is a pure function of its time, as the parallel render needs: each test time
// is reached three ways (straight from 0 on a page just loaded, frame by frame from a second before,
// and from past it, seeking back), and the three frames must be identical.
//
//   pnpm determinism            the default times (around every cue)
//   pnpm determinism 3.2 10.4   those times

import { spawnSync } from "node:child_process";
import process from "node:process";
import ffmpeg from "ffmpeg-static";

import { CUES } from "../src/score.js";
import { capture, open } from "./browser.js";



/**
 * Prints a line.
 *
 * @param {string} line The line.
 */
function log(line = "") {
  process.stdout.write(`${line}\n`);
}

const given = process.argv.slice(2).map(Number);
const times = given.length > 0 ? given : [1.3, 4.8, 6.55, 8.0, 9.6, CUES.drop + 0.1, 12.3, 16.2, 27.1, 37.5, CUES.end + 0.4, 42.5];

const { pages: [fresh, stepped], info, close } = await open(2);
const cdpFresh = await fresh.context().newCDPSession(fresh);
const cdpStepped = await stepped.context().newCDPSession(stepped);

/**
 * A frame's pixels.
 *
 * @param {Buffer} png The frame.
 * @returns {Buffer} Its RGB pixels.
 */
function pixels(png) {
  return spawnSync(ffmpeg, ["-v", "error", "-i", "-", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { input: png, maxBuffer: 1 << 26 }).stdout;
}

/**
 * How two frames differ: Chromium's rasterizer can leave a level of noise in a few pixels, which no one
 * sees; anything more means the picture depends on how the time was reached.
 *
 * @param {Buffer} a A frame's pixels.
 * @param {Buffer} b Another's.
 * @returns {{ count: number, max: number }} How many pixels differ, and by how much at most (0 to 255).
 */
function compare(a, b) {
  let count = 0;
  let max = 0;

  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);

    if (d > 0) {
      count++;
      max = Math.max(max, d);
    }
  }

  return { count, max };
}

let failed = 0;

for (const t of times) {
  // A cold jump: a page just loaded (at 0) seeks straight to it, as each render worker starts.
  await fresh.reload();
  await fresh.evaluate(async () => window.trailer.ready);

  const direct = pixels(await capture(fresh, cdpFresh, t));

  // Frame by frame, from a second before.
  for (let f = Math.max(0, Math.round((t - 1) * info.fps)); f < Math.round(t * info.fps); f++) {
    await stepped.evaluate(time => window.trailer.seek(time), f / info.fps);
  }

  const forward = pixels(await capture(stepped, cdpStepped, t));

  // From past it, seeking back.
  await stepped.evaluate(time => window.trailer.seek(time), t + 4);

  const backward = pixels(await capture(stepped, cdpStepped, t));
  const diffs = [compare(direct, forward), compare(forward, backward)];
  const same = diffs.every(d => d.max <= 2);

  failed += same ? 0 : 1;
  log(`${t.toFixed(3).padStart(7)} s  ${same ? "same" : "DIFFERENT"}  (direct/forward: ${diffs[0].count} px, up to ${diffs[0].max}; forward/backward: ${diffs[1].count} px, up to ${diffs[1].max})`);
}

await close();

if (failed > 0) {
  console.error(`${failed} time(s) render differently depending on how they're reached.`);
  process.exitCode = 1;
}
