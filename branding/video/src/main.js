// Boots the composition: loads the extension's tokens, the fonts and images, builds every shot on the
// master timeline, then hands the renderer `window.trailer`: seek to any time and read the sounds.
// Opened in a browser on its own (`pnpm dev`), it plays with a scrubber instead.

import { cues } from "./lib/sound.js";
import { seek, timeline } from "./lib/time.js";
import { loadTokens, LOGO } from "./lib/tokens.js";
import { loadUI } from "./lib/ui.js";

import { DURATION, FPS, HEIGHT, WIDTH } from "./score.js";



/**
 * Waits for an image to load and decode, so it is never drawn half-ready.
 *
 * @param {string} src Its address.
 * @returns {Promise<void>} Once decoded.
 */
async function preload(src) {
  const image = new Image();

  image.src = src;
  await image.decode();
}

/**
 * Builds the trailer.
 *
 * @returns {Promise<void>} Once ready to seek.
 */
async function boot() {
  await loadTokens();
  await loadUI();
  await Promise.all([300, 400, 600, 700, 800].map(weight => document.fonts.load(`${weight} 64px "Open Sans Variable"`)));
  // The extension's own faces, as its popup loads them.
  await Promise.all([300, 400, 700].map(weight => document.fonts.load(`${weight} 14px "Open Sans"`)));
  await document.fonts.ready;
  await Promise.all([LOGO, "/public/images/logo.png"].map(preload));

  // The shots, in order; each places itself on the timeline from the score's cues.
  const shots = await Promise.all([
    import("./shots/backdrop.js"),
    import("./shots/open.js"),
    import("./shots/drop.js"),
    import("./shots/product.js"),
    import("./shots/web.js"),
    import("./shots/end.js"),
  ]);

  for (const shot of shots) {
    shot.build(timeline);
  }

  // Ends the timeline at the trailer's length, whatever the last tween.
  timeline.set({}, {}, DURATION);
  seek(0);
}

const ready = boot();

window.trailer = {
  fps: FPS,
  width: WIDTH,
  height: HEIGHT,
  duration: DURATION,
  ready,
  seek,
  /** The master timeline, to inspect. */
  timeline,
  /**
   * The sound effects placed by the shots.
   *
   * @returns {Array<{ sound: string, at: number, gain: number }>} Each sound, when, and its gain.
   */
  sounds: () => cues,
};

// In a browser on its own: play it, with a scrubber at the bottom.
if (!new URLSearchParams(location.search).has("render")) {
  void ready.then(() => import("./preview.js")).then(({ controls }) => controls(seek, DURATION));
}
