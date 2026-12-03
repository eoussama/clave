// Renders the trailer: every frame of the composition captured in Chromium (several pages at once, each
// on its own run of frames), with motion blur from sub-frames averaged by ffmpeg, then the soundtrack,
// then H.264 + AAC.
//
//   pnpm render                     a draft, in .render/trailer.mp4 (no motion blur)
//   pnpm render --final             the trailer: motion blur, then trailer.mp4, poster.jpg and thumbnail.png here
//   pnpm render --from 10 --to 14   just those seconds' frames (then re-encode with --encode)
//   pnpm render --encode            re-encode the frames already rendered
//   --workers 8 --samples 4         pages at once; sub-frames per frame (with --final, 4 by default)

import { spawn, spawnSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import ffmpeg from "ffmpeg-static";

import { POSTER, THUMBNAIL } from "../src/score.js";
import { capture, open } from "./browser.js";
import { capture as captureUI } from "./capture.js";
import { loudness, mix } from "./mix.js";



/**
 * Prints a line.
 *
 * @param {string} line The line.
 */
function log(line = "") {
  process.stdout.write(`${line}\n`);
}

const ROOT = resolve(import.meta.dirname, "..");
const WORK = join(ROOT, ".render");
const FRAMES = join(WORK, "frames");

const args = process.argv.slice(2);

/**
 * A command-line option's value.
 *
 * @param {string} name The option, without dashes.
 * @param {number} fallback Its default.
 * @returns {number} Its value.
 */
function option(name, fallback) {
  const at = args.indexOf(`--${name}`);

  return at === -1 ? fallback : Number(args[at + 1]);
}

const final = args.includes("--final");
const encodeOnly = args.includes("--encode");
const workers = option("workers", Math.max(1, Math.min(8, cpus().length / 2)));
const samples = option("samples", final ? 4 : 1);
/** The shutter: how much of each frame's time the motion blur spans (0.5, a 180° shutter). */
const SHUTTER = 0.5;

/**
 * Runs ffmpeg.
 *
 * @param {Array<string>} ffArgs Its arguments.
 */
function ff(ffArgs) {
  const result = spawnSync(ffmpeg, ["-hide_banner", "-v", "error", "-y", ...ffArgs], { stdio: "inherit" });

  if (result.status !== 0) {
    throw new Error(`ffmpeg failed: ${ffArgs.join(" ")}`);
  }
}

/**
 * Renders a run of frames on one page. With sub-frames, they're piped to an ffmpeg that averages
 * each frame's sub-frames (`tmix`) and writes the frames; without, frames are written as captured.
 *
 * @param {import("playwright-core").Page} page The page.
 * @param {number} from The first frame.
 * @param {number} to After the last frame.
 * @param {number} fps Frames per second.
 * @param {(count: number) => void} tick Called once per frame done.
 * @returns {Promise<void>} Once written.
 */
async function renderRun(page, from, to, fps, tick) {
  const cdp = await page.context().newCDPSession(page);

  if (samples === 1) {
    for (let frame = from; frame < to; frame++) {
      await writeFile(join(FRAMES, `${String(frame).padStart(6, "0")}.png`), await capture(page, cdp, frame / fps));
      tick(1);
    }

    return;
  }

  const weights = Array.from({ length: samples }).fill("1").join(" ");
  const child = spawn(ffmpeg, [
    "-hide_banner",
    "-v",
    "error",
    "-y",
    "-f",
    "image2pipe",
    "-c:v",
    "png",
    "-framerate",
    String(fps * samples),
    "-i",
    "-",
    "-vf",
    `tmix=frames=${samples}:weights='${weights}',select='eq(mod(n\\,${samples})\\,${samples - 1})'`,
    "-fps_mode",
    "passthrough",
    "-start_number",
    String(from),
    join(FRAMES, "%06d.png"),
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const closed = new Promise((done, fail) => child.on("close", code => (code === 0 ? done() : fail(new Error(`ffmpeg exited with ${code}`)))));

  for (let frame = from; frame < to; frame++) {
    for (let k = 0; k < samples; k++) {
      // Centered on the frame's time, so a hit on a frame is sharpest there.
      const t = (frame + ((k + 0.5) / samples - 0.5) * SHUTTER) / fps;
      const png = await capture(page, cdp, Math.max(0, t));

      if (!child.stdin.write(png)) {
        await new Promise(done => child.stdin.once("drain", done));
      }
    }

    tick(1);
  }

  child.stdin.end();
  await closed;
}

/**
 * Encodes the frames and the soundtrack: H.264 (BT.709, tagged) and AAC, ready for YouTube.
 *
 * @param {number} fps Frames per second.
 * @param {string} out Where.
 */
function encode(fps, out) {
  ff([
    "-framerate",
    String(fps),
    "-i",
    join(FRAMES, "%06d.png"),
    "-i",
    join(WORK, "audio.wav"),
    "-map",
    "0:v",
    "-map",
    "1:a",
    "-shortest",
    "-vf",
    "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p",
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-tune",
    "animation",
    "-crf",
    "17",
    "-maxrate",
    "4M",
    "-bufsize",
    "8M",
    "-profile:v",
    "high",
    "-level",
    "4.2",
    "-g",
    String(fps * 2),
    "-bf",
    "2",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-color_range",
    "tv",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-movflags",
    "+faststart",
    out,
  ]);
}

const started = Date.now();

// The extension's interface, captured afresh from its components (unless only re-encoding).
if (!encodeOnly && !args.includes("--no-capture")) {
  await captureUI();
}

const { pages, info, close } = await open(encodeOnly ? 1 : workers);
const { fps, duration } = info;
const total = Math.round(duration * fps);
const first = Math.round(option("from", 0) * fps);
const last = Math.min(total, Math.round(option("to", duration) * fps));

await mkdir(FRAMES, { recursive: true });

// The soundtrack, with the sound effects the shots placed.
const cues = await pages[0].evaluate(() => window.trailer.sounds());

const { gains, master } = await mix(cues, join(WORK, "audio.wav"));

log(`Soundtrack: ${cues.length} sound effects, set from ${Math.min(...gains).toFixed(1)} to ${Math.max(...gains).toFixed(1)} dB (${gains.filter(g => Math.abs(g) >= 24).length} at the limit); the whole ${master.toFixed(1)} dB. ${loudness(join(WORK, "audio.wav"))}`);

if (!encodeOnly) {
  if (first === 0 && last === total) {
    await rm(FRAMES, { recursive: true, force: true });
    await mkdir(FRAMES, { recursive: true });
  }

  let done = 0;
  const count = last - first;
  const size = Math.ceil(count / pages.length);
  const tick = (n) => {
    done += n;

    if (done % 30 === 0 || done === count) {
      const elapsed = (Date.now() - started) / 1000;

      process.stdout.write(`\rFrames: ${done}/${count} (${(done / elapsed).toFixed(1)}/s, ${Math.round(((count - done) * elapsed) / done)} s left)   `);
    }
  };

  log(`Rendering frames ${first} to ${last - 1} at ${fps} fps, ${samples} sub-frame(s) each, on ${pages.length} page(s).`);
  await Promise.all(pages.map(async (page, i) => renderRun(page, first + i * size, Math.min(last, first + (i + 1) * size), fps, tick)));
  process.stdout.write("\n");
}

await close();

const out = final ? join(ROOT, "trailer.mp4") : join(WORK, "trailer.mp4");

encode(fps, out);

// The YouTube thumbnail (1280×720) and the landing page's poster (1920×1080), from frames.
const frame = time => join(FRAMES, `${String(Math.round(time * fps)).padStart(6, "0")}.png`);

ff(["-i", frame(THUMBNAIL), "-vf", "scale=1280:720:flags=lanczos", final ? join(ROOT, "thumbnail.png") : join(WORK, "thumbnail.png")]);
ff(["-i", frame(POSTER), "-q:v", "2", final ? join(ROOT, "poster.jpg") : join(WORK, "poster.jpg")]);

log(`Done in ${Math.round((Date.now() - started) / 1000)} s: ${out}`);
