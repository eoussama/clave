// The sound effects, placed by the shots next to the motion they go with. The render reads the list
// from the page and mixes them over the music (scripts/mix.js); each plays so that its sync point
// (from the kit's data, in src/score.js) meets the moment given here.

import { SOUNDS } from "../score.js";



/** Every sound placed: which, when its sync point meets (seconds), and its gain (dB). */
export const cues = [];

/**
 * Places a sound effect.
 *
 * @param {keyof typeof SOUNDS} sound The sound, from SFX Kit.
 * @param {number} at The moment it meets, in seconds.
 * @param {number} gain Its gain, in dB.
 */
export function sfx(sound, at, gain = 0) {
  if (!(sound in SOUNDS)) {
    throw new Error(`Unknown sound: ${sound}`);
  }

  cues.push({ sound, at, gain });
}
