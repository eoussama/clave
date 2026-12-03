// Kinetic type, in Open Sans (the extension's typeface), variable in weight and width. Lines are split
// into words (and words into letters) behind masks; they rise into place, opening from condensed to
// normal width as they land, and leave by lifting away out of focus.

import gsap from "gsap";

import { effect, progress } from "./time.js";



/**
 * Builds a headline: each word in a mask, each letter in its own span.
 *
 * @param {string} text The text; `\n` breaks lines, and `*word*` marks the accent.
 * @param {object} options How it looks.
 * @param {number} options.size The font size, in pixels.
 * @param {number} options.weight The weight, 300 to 800.
 * @param {string} options.className More classes.
 * @returns {HTMLElement} The headline.
 */
export function headline(text, { size = 96, weight = 800, className = "" } = {}) {
  const root = document.createElement("div");

  root.className = `headline ${className}`;
  root.style.fontSize = `${size}px`;
  root.style.fontWeight = String(weight);

  // Inside `*...*`: the accent, over one word or several.
  let accented = false;

  for (const line of text.split("\n")) {
    const row = document.createElement("div");

    row.className = "headline__line";

    for (const raw of line.split(" ")) {
      const accent = accented || raw.startsWith("*");
      const word = raw.replace(/^\*/, "").replace(/\*$/, "");

      accented = accent && !(raw.endsWith("*") && raw.length > 1);

      const mask = document.createElement("span");
      const inner = document.createElement("span");

      mask.className = "headline__mask";
      inner.className = `headline__word${accent ? " headline__word--accent" : ""}`;

      for (const char of word) {
        const span = document.createElement("span");

        span.className = "headline__char";
        span.textContent = char;
        inner.append(span);
      }

      mask.append(inner);
      row.append(mask, " ");
    }

    root.append(row);
  }

  return root;
}

/**
 * The words of a headline.
 *
 * @param {HTMLElement} root The headline.
 * @returns {Array<HTMLElement>} Its words.
 */
export function words(root) {
  return [...root.querySelectorAll(".headline__word")];
}

/**
 * The letters of a headline.
 *
 * @param {HTMLElement} root The headline.
 * @returns {Array<HTMLElement>} Its letters.
 */
export function chars(root) {
  return [...root.querySelectorAll(".headline__char")];
}

/**
 * Words rise into place from behind their masks, opening from condensed to normal width.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {HTMLElement | Array<HTMLElement>} targets A headline, or the words to bring in.
 * @param {number} at When the first word starts.
 * @param {object} options Timing.
 * @param {number} options.stagger Between words.
 * @param {number} options.duration Each word's rise.
 */
export function rise(tl, targets, at, { stagger = 0.06, duration = 0.7 } = {}) {
  const list = Array.isArray(targets) ? targets : words(targets);

  tl.fromTo(list, { yPercent: 115, fontStretch: "75%", rotation: 4 }, { yPercent: 0, fontStretch: "100%", rotation: 0, duration, stagger, ease: "clave", immediateRender: true }, at);
}

/**
 * Letters drop in one by one, each from above with a little blur, landing hard.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {HTMLElement} root The headline.
 * @param {number} at When.
 * @param {object} options Timing.
 * @param {number} options.stagger Between letters.
 * @param {number} options.duration Each letter.
 */
export function drop(tl, root, at, { stagger = 0.025, duration = 0.5 } = {}) {
  tl.fromTo(chars(root), { yPercent: -60, opacity: 0, scale: 1.4 }, { yPercent: 0, opacity: 1, scale: 1, duration, stagger, ease: "settle", immediateRender: true }, at);
}

/**
 * A headline (placed as a body) lifts away, out of focus.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {import("./camera.js").TBody} b The headline's body.
 * @param {number} at When.
 * @param {number} duration How long.
 */
export function leave(tl, b, at, duration = 0.45) {
  tl.to(b, { opacity: 0, dy: -40, blur: 14, duration, ease: "power2.in" }, at);
}

/**
 * Text typed into an element, a letter at a time, with a caret.
 *
 * @param {HTMLElement} element Where it's typed.
 * @param {string} text What.
 * @param {number} from When the first letter comes.
 * @param {number} to When the last does.
 * @param {object} options How.
 * @param {boolean} options.caret Show a caret while typing.
 */
export function typing(element, text, from, to, { caret = true } = {}) {
  const value = document.createElement("span");
  const cursor = document.createElement("span");

  cursor.className = "caret";
  element.append(value, cursor);

  effect((t) => {
    const count = Math.round(progress(t, from, to) * text.length);

    value.textContent = text.slice(0, count);
    // The caret blinks at rest, and holds while letters come.
    const typingNow = t >= from && t <= to;

    cursor.style.opacity = caret && (typingNow || (Math.floor(t * 2.2) % 2 === 0)) && t < to + 1.2 ? "1" : "0";
  });
}

export { gsap };
