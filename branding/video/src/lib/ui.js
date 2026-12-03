// Clave's interface, as the extension draws it: copies of the real popup in each state the trailer
// shows (captured by scripts/capture.js from the extension's own components), with its compiled
// styles. Nothing here imitates the interface; the trailer only moves these copies, a cursor over
// them, and the morph, ripples and lifts the extension itself makes.

import gsap from "gsap";

import { sfx } from "./sound.js";
import { effect } from "./time.js";



/** The popup's own size, in pixels. */
export const POPUP = { width: 380, height: 520 };

/** The captured states, by name. */
let SHOTS = {};

/**
 * An element from markup.
 *
 * @param {string} markup The markup, one root element.
 * @returns {HTMLElement} The element.
 */
export function html(markup) {
  const template = document.createElement("template");

  template.innerHTML = markup.trim();

  return template.content.firstElementChild;
}

/**
 * Loads the captured interface and its styles. The extension's styles apply inside `.ui` only (its
 * resets would otherwise reach the trailer's own type), and its own animations are stopped: the
 * trailer moves everything itself, on its timeline.
 *
 * @returns {Promise<void>} Once loaded.
 */
export async function loadUI() {
  const { css, shots } = await (await fetch("/branding/video/.render/capture/ui.json")).json();
  const style = document.createElement("style");

  SHOTS = shots;
  style.textContent = [
    ...css.top,
    `@scope (.ui) {\n${css.scoped.join("\n")}\n}`,
    ".ui *, .ui *::before, .ui *::after { animation: none !important; transition: none !important; }",
  ].join("\n");
  document.head.append(style);
}

/**
 * A copy of the popup in one of its captured states, at its own size (380 × 520), as the browser
 * shows it: its scheme's tokens and its page's text styles put back around it.
 *
 * @param {string} name The state.
 * @returns {HTMLElement} The popup.
 */
export function screen(name) {
  const shot = SHOTS[name];

  if (shot === undefined) {
    throw new Error(`No captured state: ${name} (run pnpm capture)`);
  }

  const root = document.createElement("div");

  root.className = "ui";
  root.dir = shot.dir;
  root.lang = shot.lang;
  root.dataset.screen = name;

  for (const [property, value] of Object.entries({ ...shot.vars, ...shot.body })) {
    root.style.setProperty(property, value);
  }

  // The direction again inside: the copy's styles are scoped to .ui, where a rule such as
  // `[dir="rtl"] .clip__content` only looks at what's in it, not at .ui itself.
  root.innerHTML = `<div class="ui__app" dir="${shot.dir}" lang="${shot.lang}">${shot.html}</div>`;

  return root;
}

/**
 * Where an element sits in its popup, in the popup's own pixels. Measured while nothing is moved yet.
 *
 * @param {HTMLElement} element The element.
 * @returns {{ x: number, y: number, width: number, height: number }} Its box.
 */
export function boxOf(element) {
  const ui = element.closest(".ui");
  const outer = ui.getBoundingClientRect();
  const inner = element.getBoundingClientRect();
  const scale = outer.width / POPUP.width;

  return { x: (inner.left - outer.left) / scale, y: (inner.top - outer.top) / scale, width: inner.width / scale, height: inner.height / scale };
}

/**
 * The center of an element in its popup.
 *
 * @param {HTMLElement} element The element.
 * @returns {{ x: number, y: number }} The point.
 */
export function centerOf(element) {
  const box = boxOf(element);

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * The popup the trailer follows: every state it goes through stacked in one frame, one shown at a
 * time, with a layer over them for the cursor, ripples and morphs.
 */
export class Hero {
  /**
   * Builds the frame.
   *
   * @param {Array<string>} names The states it goes through.
   */
  constructor(names) {
    /** The frame: place it in the world. */
    this.el = html(`<div class="hero"><div class="hero__frame"><div class="hero__screens"></div><div class="hero__over"></div></div></div>`);
    this.screens = this.el.querySelector(".hero__screens");
    /** Over the screens, in the popup's own pixels. */
    this.over = this.el.querySelector(".hero__over");
    /** Each state's copy, by name. */
    this.states = {};

    for (const name of names) {
      const copy = screen(name);

      this.screens.append(copy);
      this.states[name] = copy;
    }
  }

  /**
   * Switches to a state.
   *
   * @param {gsap.core.Timeline} tl The timeline.
   * @param {string} name The state.
   * @param {number} at When.
   */
  show(tl, name, at) {
    for (const [other, copy] of Object.entries(this.states)) {
      tl.set(copy, { display: other === name ? "block" : "none" }, at);
    }
  }

  /**
   * An element of a state.
   *
   * @param {string} name The state.
   * @param {string} selector The element.
   * @returns {HTMLElement} The element.
   */
  find(name, selector) {
    const found = this.states[name].querySelector(selector);

    if (found === null) {
      throw new Error(`Nothing matches ${selector} in ${name}`);
    }

    return found;
  }

  /**
   * A clip's row in a state.
   *
   * @param {string} name The state.
   * @param {string} id The clip's ID.
   * @returns {HTMLElement} Its row.
   */
  row(name, id) {
    return this.find(name, `[data-clip-id="${id}"]`);
  }
}

/**
 * A color written with the popup's tokens (`hsl(var(--color-primary-hsl), var(--l97))`), worked out
 * where an element is, for GSAP, which can't read `var()`.
 *
 * @param {HTMLElement} element Where (its popup's scheme).
 * @param {string} value The color.
 * @returns {string} The color, as `rgb()`.
 */
export function tokenColor(element, value) {
  const probe = document.createElement("span");

  probe.style.color = value;
  element.append(probe);

  const color = getComputedStyle(probe).color;

  probe.remove();

  return color;
}

/**
 * Shows a row as the pointer sees it: its controls in place of its age, its tile a little larger.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {HTMLElement} row The row.
 * @param {number} at When the pointer comes over it.
 * @param {number} [until] When it leaves.
 */
export function hover(tl, row, at, until) {
  const controls = row.querySelector(".clip__controls");
  const age = row.querySelector(".clip__age");
  const badge = row.querySelector(".clip__badge");

  tl.set(row, { backgroundColor: tokenColor(row, "hsl(var(--color-primary-hsl), var(--l97))") }, at);
  tl.set(controls, { opacity: 1 }, at);
  tl.set(age, { opacity: 0 }, at);
  tl.set(badge, { scale: 1.06 }, at);

  if (until !== undefined) {
    tl.set(row, { backgroundColor: "" }, until);
    tl.set(controls, { opacity: 0 }, until);
    tl.set(age, { opacity: 1 }, until);
    tl.set(badge, { scale: 1 }, until);
  }
}

/**
 * The extension's ripple (src/lib/actions/ripple.ts): a circle spreading from where something is
 * pressed, then fading.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {HTMLElement} over The layer over the popup.
 * @param {{ x: number, y: number }} point Where it's pressed.
 * @param {{ x: number, y: number, width: number, height: number }} box The box it stays within.
 * @param {number} at When.
 */
export function ripple(tl, over, point, box, at) {
  const size = Math.hypot(box.width, box.height) * 2;
  const frame = html(`<div class="ripple-frame"><span class="ripple-dot"></span></div>`);
  const dot = frame.firstElementChild;

  gsap.set(frame, { left: box.x, top: box.y, width: box.width, height: box.height, opacity: 0 });
  gsap.set(dot, { left: point.x - box.x - size / 2, top: point.y - box.y - size / 2, width: size, height: size, scale: 0 });
  over.append(frame);
  tl.set(frame, { opacity: 1 }, at);
  tl.to(dot, { scale: 1, duration: 0.4, ease: "power2.out" }, at);
  tl.to(frame, { opacity: 0, duration: 0.5, ease: "power1.out" }, at + 0.3);
}

/**
 * The pointer over a popup: it glides from point to point and clicks.
 */
export class Cursor {
  /**
   * Puts the pointer over a popup's frame.
   *
   * @param {HTMLElement} over The layer over the popup (`Hero.over`).
   * @param {{ x: number, y: number }} start Where it starts.
   */
  constructor(over, start) {
    this.over = over;
    this.el = html(`<svg class="cursor" viewBox="0 0 28 32" width="28" height="32"><path d="M3 2 L3 25 L9.2 19.6 L13.4 29 L17.6 27.1 L13.5 18 L22 18 Z" /></svg>`);
    this.state = { x: start.x, y: start.y, press: 1, opacity: 0 };
    over.append(this.el);

    effect(() => {
      const { x, y, press, opacity } = this.state;

      // Its tip, at (3, 2) in its drawing, on the point.
      this.el.style.transform = `translate(${x - 3}px, ${y - 2}px) scale(${press})`;
      this.el.style.opacity = String(opacity);
    });
  }

  /**
   * Shows or hides it.
   *
   * @param {gsap.core.Timeline} tl The timeline.
   * @param {number} at When.
   * @param {boolean} visible Shown.
   */
  fade(tl, at, visible = true) {
    tl.to(this.state, { opacity: visible ? 1 : 0, duration: 0.2, ease: "power1.out" }, at);
  }

  /**
   * Glides to a point.
   *
   * @param {gsap.core.Timeline} tl The timeline.
   * @param {number} at When it sets off.
   * @param {number} duration How long.
   * @param {{ x: number, y: number }} to Where to.
   */
  move(tl, at, duration, to) {
    tl.to(this.state, { x: to.x, y: to.y, duration, ease: "power3.inOut" }, at);
  }

  /**
   * Clicks where it is: it presses, and, for a left click on something, a ripple spreads from it.
   *
   * @param {gsap.core.Timeline} tl The timeline.
   * @param {number} at When the click lands.
   * @param {{ x: number, y: number, width: number, height: number }} [box] What it presses, for the ripple.
   * @param {{ x: number, y: number }} [point] Where (the cursor's point, by default given by the caller).
   */
  click(tl, at, box, point) {
    tl.to(this.state, { press: 0.82, duration: 0.06, ease: "power2.out" }, at - 0.06);
    tl.to(this.state, { press: 1, duration: 0.18, ease: "power2.out" }, at);
    sfx("click-tap-soft", at, -4);

    if (box !== undefined && point !== undefined) {
      ripple(tl, this.over, point, box, at);
    }
  }
}

/**
 * A key, drawn like the extension's `kbd`, at the trailer's size.
 *
 * @param {string} label What's on it.
 * @returns {HTMLElement} The key.
 */
export function keycap(label) {
  const element = document.createElement("kbd");

  element.className = "key";
  element.innerHTML = `<span class="key__top"></span>`;
  element.firstElementChild.textContent = label;

  return element;
}

/** A captured clip of each kind, to dress as another clip of that kind. */
const KIND_SAMPLES = { link: "roadmap", color: "teal", snippet: "reply", code: "config", locked: "wifi", password: "wifi", text: "tagline", email: "maya", number: "phone" };

/**
 * A clip on its own, as a card: a real row of the popup (from a captured state) with other words.
 *
 * @param {{ kind: string, content: string, title?: string, tags?: Array<string> }} clip The clip.
 * @param {string} state The state to take the row from (its scheme and language).
 * @returns {HTMLElement} The card.
 */
export function chip(clip, state = "list-dark") {
  const copy = screen(state);
  const row = copy.querySelector(`[data-clip-id="${KIND_SAMPLES[clip.kind] ?? "tagline"}"]`).cloneNode(true);
  const title = row.querySelector(".clip__title");
  // Its text, directly in the element or in a <bdi> inside it.
  const content = row.querySelector(".clip__content bdi") ?? row.querySelector(".clip__content");

  content.textContent = clip.kind === "locked" || clip.kind === "password" ? "•".repeat(Math.min(18, clip.content.length + 6)) : clip.content;

  for (const extra of row.querySelectorAll(".clip__pin, .clip__age, .clip__tag, .clip__controls")) {
    extra.remove();
  }

  if (title !== null) {
    if (clip.title) {
      (title.querySelector("bdi") ?? title).textContent = clip.title;
    }
    else {
      title.remove();
    }
  }

  if (!clip.title) {
    row.querySelector(".clip__head")?.remove();
  }

  if (clip.kind === "color") {
    row.querySelector(".clip__badge").style.setProperty("--swatch", clip.content);
  }

  copy.classList.add("chip");
  copy.style.removeProperty("background-color");
  copy.replaceChildren(row);

  // Drawn at twice its size inside a frame that is placed (a zoom on the placed element would double its moves).
  const frame = html(`<div class="chip-frame"></div>`);

  frame.append(copy);

  return frame;
}
