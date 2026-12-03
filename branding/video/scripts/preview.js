// Stills of the composition, without a full render: `pnpm preview 1.2 10.2 38.5` saves those frames,
// `--sheet` lays them out on one contact sheet, `--strip 10.1 0.25` saves 12 frames in a row from
// 10.1 s (one every 0.25 frame, to judge a move or a hit frame by frame).

import { spawnSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import process from "node:process";
import ffmpeg from "ffmpeg-static";

import { capture, open } from "./browser.js";



/**
 * Prints a line.
 *
 * @param {string} line The line.
 */
function log(line = "") {
  process.stdout.write(`${line}\n`);
}

const OUT = resolve(import.meta.dirname, "../.render/stills");

const args = process.argv.slice(2);
const sheet = args.includes("--sheet");
const stripAt = args.indexOf("--strip");
let times = args.filter(arg => !arg.startsWith("--")).map(Number);

const { pages, info, close } = await open(1);
const [page] = pages;
const cdp = await page.context().newCDPSession(page);

if (stripAt !== -1) {
  const from = Number(args[stripAt + 1]);
  const step = Number(args[stripAt + 2] ?? 1) / info.fps;

  times = Array.from({ length: 12 }, (_, i) => from + i * step);
}
else if (times.length === 0) {
  // Every second.
  times = Array.from({ length: Math.ceil(info.duration) }, (_, i) => i);
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const files = [];

for (const t of times) {
  const file = join(OUT, `t-${t.toFixed(3).padStart(7, "0")}.png`);

  await writeFile(file, await capture(page, cdp, t));
  files.push(file);
}

await close();

if (sheet || stripAt !== -1) {
  const columns = stripAt === -1 ? 6 : 4;
  const rows = Math.ceil(files.length / columns);
  const list = join(OUT, "list.txt");

  await writeFile(list, files.map(file => `file '${file.replaceAll("\\", "/")}'`).join("\n"));
  spawnSync(ffmpeg, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-vf", `scale=480:-1,tile=${columns}x${rows}:padding=4:color=white`, "-frames:v", "1", join(OUT, "sheet.png")], { stdio: "inherit" });
  log(join(OUT, "sheet.png"));
}
else {
  log(files.join("\n"));
}

