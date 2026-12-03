// The score: the music, how it is cut, its beat grid in the trailer's own time, and the sound effects.
// The audio mix (scripts/mix.js) and the picture (src/main.js) both read it, so a change here moves
// sound and picture together. Shots are placed in bars and beats, never in raw seconds.

/** Frames per second of the trailer. */
export const FPS = 60;

/** Its size. */
export const WIDTH = 1920;
export const HEIGHT = 1080;

/**
 * The track: "Elevate Inspirate" by Bryan Teoh, dedicated to the public domain (CC0) through FreePD.
 * Its beat grid, fitted by `pnpm beats` on its onsets (within 2 ms) and shifted onto the transients.
 * Two tempos: a soft intro, then, after a three-beat break, the main section from its drop.
 */
export const MUSIC = {
  file: "audio/music/elevate-inspirate.mp3",
  /** The intro: plucked arpeggios, no drums. */
  intro: { start: 0.5546, period: 0.56074 },
  /** The main section: drums from the drop, an 8-bar loop (C C F F Am F C C) played twice, A then B. */
  main: { start: 19.7025, period: 0.58826 },
  /**
   * How far after the fitted grid the drums really hit, in seconds: onsets are stamped early by the
   * analysis window (`pnpm beats` measures it on the track itself, and on clicks at known times).
   */
  offset: 0.029,
  /** How much the intro, which sits about 16 dB under the main section, is lifted, in dB. */
  introGain: 6,
};

const INTRO_BAR = MUSIC.intro.period * 4;
const MAIN_BAR = MUSIC.main.period * 4;

/**
 * A time in the source track, on the intro grid.
 *
 * @param {number} bar The bar, from 1.
 * @param {number} beat The beat in the bar, from 1 (fractions for offbeats).
 * @returns {number} Seconds into the source track.
 */
function sourceIntro(bar, beat = 1) {
  return MUSIC.intro.start + MUSIC.offset + (bar - 1) * INTRO_BAR + (beat - 1) * MUSIC.intro.period;
}

/**
 * A time in the source track, on the main grid (bar 1 beat 1 is the drop).
 *
 * @param {number} bar The bar, from 1 (0 and below for the break before the drop).
 * @param {number} beat The beat in the bar, from 1.
 * @returns {number} Seconds into the source track.
 */
function sourceMain(bar, beat = 1) {
  return MUSIC.main.start + MUSIC.offset + (bar - 1) * MAIN_BAR + (beat - 1) * MUSIC.main.period;
}

/** The length of the source track, in seconds. */
const SOURCE_END = 64.47;

/**
 * The cut: the parts of the track played, in order, each ending on a downbeat. The intro from its
 * 5th bar runs through the break, the drop and bars 1 to 3; then, one half-phrase on, the bar-8 fill
 * (F to C, a plain cadence), the whole B phrase with its melody, and the outro's closing chord,
 * left as written.
 */
export const EDIT = [
  { from: sourceIntro(5), to: sourceMain(4) },
  { from: sourceMain(8), to: SOURCE_END },
];

/** The crossfade at each splice, ending on the downbeat, in seconds. */
export const CROSSFADE = 0.015;

/** Where each part starts in the trailer. */
const PART_STARTS = EDIT.reduce((starts, part, i) => [...starts, i === 0 ? 0 : starts[i - 1] + (EDIT[i - 1].to - EDIT[i - 1].from)], []);

/**
 * Maps a time in the source track to the trailer.
 *
 * @param {number} source Seconds into the source track.
 * @returns {number} Seconds into the trailer.
 */
export function toTrailer(source) {
  for (let i = EDIT.length - 1; i >= 0; i--) {
    if (source >= EDIT[i].from) {
      return PART_STARTS[i] + source - EDIT[i].from;
    }
  }

  return source - EDIT[0].from;
}

/** How long the trailer runs, in seconds: the last chord rings out by 43.6 s. */
export const DURATION = 44;

/** The frame the YouTube thumbnail is taken from: the logo and "Clave remembers.". */
export const THUMBNAIL = 12.2;

/** The frame the landing page's poster is taken from: the popup, a clip just copied, all settled. */
export const POSTER = 14.28;

/** The beat in seconds, in each section. */
export const BEAT = { intro: MUSIC.intro.period, main: MUSIC.main.period };

/** A bar in seconds, in each section. */
export const BAR = { intro: INTRO_BAR, main: MAIN_BAR };

/** The drop, in the trailer. */
const DROP = toTrailer(sourceMain(1));

/**
 * A time in the trailer on the intro grid: its 4 bars (the source's bars 5 to 8), the last of them
 * 3 beats long. The trailer starts on the intro's first downbeat.
 *
 * @param {number} bar The bar of the trailer's intro, from 1.
 * @param {number} beat The beat, from 1 (fractions for offbeats).
 * @returns {number} Seconds into the trailer.
 */
export function intro(bar, beat = 1) {
  return ((bar - 1) * 4 + beat - 1) * MUSIC.intro.period;
}

/**
 * The trailer's main section, in bars from the drop: bars 1 to 3 are the source's A1 to A3, bar 4
 * the fill (source bar 8), bars 5 to 12 the B phrase (source 9 to 16), and bar 13 the outro's chord.
 * Bar 0 is the break: its beats 2 to 4 lead into the drop. The cut keeps the grid unbroken (`pnpm
 * beats` checks it), so any beat, a pickup before a splice included, is counted from the drop.
 *
 * @param {number} bar The bar, from 1 (0 for the break).
 * @param {number} beat The beat, from 1 (fractions for offbeats, 0 and below for pickups).
 * @returns {number} Seconds into the trailer.
 */
export function bar(bar, beat = 1) {
  return DROP + ((bar - 1) * 4 + beat - 1) * MUSIC.main.period;
}

/** The moments everything is placed on, in seconds. */
export const CUES = {
  /** The first sound. */
  start: 0,
  /** The intro's arpeggio runs out and the break begins: three beats of near silence. */
  break: bar(0, 2),
  /** The drums come in. */
  drop: bar(1),
  /** The fill bar, from F back to C, into the B phrase. */
  fill: bar(4),
  /** The B phrase: the melody comes in. */
  melody: bar(5),
  /** The second fill, into the outro. */
  lastFill: bar(12),
  /** The closing chord: the end card. */
  end: bar(13),
};

/**
 * The sound effects (SFX Kit by Wyzowl, CC0), each placed so its sync point meets its moment.
 * `sync` is the sound's own sync point, from the kit's data; `gain` is in dB.
 */
export const SOUNDS = {
  "click-tap-soft": { sync: 0.009 },
  "keyboard-letter-soft": { sync: 0.009 },
  "pop-small-in": { sync: 0.010 },
  "pop-medium-in": { sync: 0.011 },
  "whoosh-fast-soft": { sync: 0.099 },
  "whoosh-medium-soft": { sync: 0.229 },
  "whoosh-slow-soft": { sync: 0.452 },
  "reverse-whoosh-medium-soft": { sync: 0.679 },
  "reverse-whoosh-long-soft": { sync: 1.192 },
  "swish-soft": { sync: 0.085 },
  "zip-in-soft": { sync: 0.294 },
  "impact-light-soft": { sync: 0.012 },
  "boom-hit-soft": { sync: 0.031 },
  "shimmer-medium-soft": { sync: 0.011 },
  "shimmer-short-soft": { sync: 0.012 },
  "mechanical-lock-light": { sync: 0.210 },
  "click-latch-soft": { sync: 0.011 },
  "notification-message-out-soft": { sync: 0.061 },
  "transform-morph": { sync: 0.002 },
};
