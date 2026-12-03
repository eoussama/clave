// The product, bars 2 to 7, 10 and 11: the real popup (captured from the extension), moved by a
// pointer on the beat. Its logo lands in it; a click copies; a row opens into its detail; a PIN
// unlocks a sensitive clip; Copy as turns JSON pretty; a drag springs into place; a snippet fills
// itself in; a QR code goes to a phone; and it turns dark, then through its languages.

import gsap from "gsap";

import { body, camera, jump, move, punch } from "../lib/camera.js";
import { sfx } from "../lib/sound.js";
import { spring } from "../lib/time.js";
import { caption } from "../lib/type.js";
import { boxOf, centerOf, Cursor, Hero, hover, html, POPUP, ripple, tokenColor } from "../lib/ui.js";
import { bar } from "../score.js";
import { lockup } from "./drop.js";



/** Where the popup stands in the world: right of center, with the captions on its left. */
export const HERO = { x: 640, y: 40 };

/** The popup's scale in the world (it's drawn at twice its size). */
const SCALE = 2;

/** Where the captions end, left of the popup. */
const CAPTION_X = HERO.x - (POPUP.width * SCALE) / 2 - 110;

/**
 * The camera on the popup: at a distance, the popup on the right half of the frame, the captions on
 * the left (1500 shows it whole; closer, it fills more; captions fit down to about 1300).
 *
 * @param {number} distance How far.
 * @param {object} more Anything else (ty, ry, rx...).
 * @returns {object} The camera's state.
 */
function view(distance, more = {}) {
  return { tx: HERO.x - 420 * distance / 1500, ty: HERO.y, distance, rz: 0, aperture: 0, ...more };
}

/** How wide captions may be, so they stay in frame at the closest view. */
const FIT = 680;

/** The states the popup goes through, in order. */
const STATES = [
  "list",
  "copied",
  "detail",
  "pin",
  "pin-typed",
  "pin-copied",
  "menu-config-base",
  "menu-config",
  "custom",
  "list-after",
  "snippet",
  "snippet-typed",
  "qr",
  "list-dark",
  "dark-fr",
  "dark-es",
  "dark-de",
  "dark-it",
  "dark-pt_BR",
  "dark-ar",
];

/**
 * A point of the popup, in the world (the popup facing the camera).
 *
 * @param {{ x: number, y: number }} point In the popup's own pixels.
 * @returns {{ x: number, y: number }} In the world.
 */
function toWorld(point) {
  return { x: HERO.x + (point.x - POPUP.width / 2) * SCALE, y: HERO.y + (point.y - POPUP.height / 2) * SCALE };
}

/**
 * Builds the product shots.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 */
export function build(tl) {
  const hero = new Hero(STATES);
  const h = body(hero.el, { x: HERO.x, y: HERO.y, opacity: 0, dof: false });
  const cursor = new Cursor(hero.over, { x: 330, y: 560 });
  const point = (state, selector) => centerOf(hero.find(state, selector));
  const rowOf = (state, id) => hero.row(state, id);
  const mainOf = (state, id) => boxOf(rowOf(state, id).querySelector(".clip__main"));

  // Derived states: the PIN a digit at a time, the name a letter at a time.
  derive(hero, "pin-typed", ["pin-1", "pin-2", "pin-3"], (copy, i) => copy.querySelector("input").setAttribute("value", "1234".slice(0, i + 1)));
  derive(hero, "snippet-typed", ["snippet-1", "snippet-2", "snippet-3"], (copy, i) => {
    const typed = "Maya".slice(0, i + 1);

    copy.querySelector("input").setAttribute("value", typed);

    for (const node of walk(copy)) {
      node.textContent = node.textContent.replace("Hi Maya,", `Hi ${typed},`);
    }
  });

  hero.show(tl, "list", 0);
  cursor.fade(tl, 0, false);

  // ——— Bar 2: the logo lands in the popup, which opens around it; a click copies. ———
  const b2 = bar(2);
  const logoTarget = toWorld(point("list", ".brand__logo img"));

  tl.to(lockup.line, { opacity: 0, dy: -40, blur: 12, duration: 0.4, ease: "power2.in" }, b2 - 0.25);
  // (Its drift left it 20 higher.)
  tl.to(lockup.logo, { x: logoTarget.x, y: logoTarget.y + 20, scale: 64 / 300, duration: 0.75, ease: "clave" }, b2 - 0.1);
  tl.to(lockup.logo, { opacity: 0, duration: 0.12 }, b2 + 0.6);
  jump(tl, h, b2 - 0.05, { opacity: 1, scale: 0.9, z: -260, rx: 6 }, { scale: 1, z: 0, rx: 0, duration: 0.9, ease: "clave" });
  move(tl, b2 - 0.2, 0.95, view(1500, { rx: 2, ry: -5 }), "glide");
  sfx("whoosh-medium-soft", b2 + 0.1, -4);

  const rows = [...hero.states.list.querySelectorAll(".clips-item")];

  tl.fromTo(rows, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.5, ease: "clave", stagger: 0.05, immediateRender: true }, b2 + 0.2);

  const teal = mainOf("list", "teal");
  const tealPoint = { x: teal.x + teal.width * 0.42, y: teal.y + teal.height / 2 };

  cursor.fade(tl, bar(2, 2));
  cursor.move(tl, bar(2, 2), bar(2, 3) - bar(2, 2) - 0.08, tealPoint);
  hover(tl, rowOf("list", "teal"), bar(2, 2.6), bar(2, 3) + 0.12);
  cursor.click(tl, bar(2, 3), teal, tealPoint);
  tl.to(rowOf("list", "teal").querySelector(".clip__control--copy .clip__control-element"), { y: -15, opacity: 0, duration: 0.12, ease: "power1.in" }, bar(2, 3));
  hero.show(tl, "copied", bar(2, 3) + 0.12);
  hover(tl, rowOf("copied", "teal"), bar(2, 3) + 0.12, bar(3) - 0.3);
  tl.fromTo(rowOf("copied", "teal").querySelector(".clip__control--copy .clip__control-element"), { y: 15, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22, ease: "settle", immediateRender: true }, bar(2, 3) + 0.12);
  sfx("pop-small-in", bar(2, 3) + 0.2, -3);
  // In on the rows, the header still in frame.
  move(tl, bar(2, 2.4), 1, view(1400, { ty: HERO.y - 40, ry: -5, rx: 3 }), "clave");
  caption(tl, "Click.\n*Copied.*", { x: CAPTION_X, y: toWorld(tealPoint).y - 30, first: bar(2, 2.5), second: bar(2, 3) + 0.1, out: bar(3) - 0.2, size: 110, fit: FIT });

  // ——— Bar 3: the row opens into its detail, and folds back. ———
  const b3 = bar(3);
  const roadRow = boxOf(rowOf("copied", "roadmap"));
  const openPoint = point("copied", "[data-clip-id=\"roadmap\"] .clip__control--open");
  const dialog = boxOf(hero.find("detail", ".modal__element"));

  cursor.move(tl, bar(2, 4), b3 - bar(2, 4) - 0.1, openPoint);
  hover(tl, rowOf("copied", "roadmap"), bar(2, 4) + 0.25, b3);
  cursor.click(tl, b3, boxOf(hero.find("copied", "[data-clip-id=\"roadmap\"] .clip__control--open")), openPoint);
  morph(tl, hero, roadRow, dialog, b3 + 0.02, 0.5);
  crossfade(tl, hero, "copied", "detail", b3 + 0.32, 0.2);
  cursor.fade(tl, b3 + 0.3, false);
  move(tl, b3, 1.3, view(1400, { ty: toWorld({ x: 0, y: dialog.y + dialog.height / 2 }).y, ry: -3, rx: 1 }), "clave");
  sfx("transform-morph", b3 + 0.02, -6);
  caption(tl, "Open it\n*in full.*", { x: CAPTION_X, y: HERO.y - 20, first: b3 + 0.05, second: bar(3, 3), out: bar(4) - 0.25, size: 104, fit: FIT });

  // It folds back into its row on the quiet beat.
  morph(tl, hero, dialog, roadRow, bar(3, 4) - 0.1, 0.38);
  crossfade(tl, hero, "detail", "list", bar(3, 4) - 0.12, 0.15);
  sfx("whoosh-fast-soft", bar(3, 4) + 0.05, -8);

  // ——— Bar 4, the fill: a sensitive clip asks for the PIN, digit by digit, and unlocks. ———
  const b4 = bar(4);
  const wifi = mainOf("list", "wifi");
  const wifiPoint = { x: wifi.x + wifi.width * 0.45, y: wifi.y + wifi.height / 2 };
  const unlockPoint = point("pin-typed", ".modal__foot .btn--primary");

  cursor.fade(tl, bar(3, 4) + 0.2);
  cursor.move(tl, bar(3, 4) + 0.15, b4 - bar(3, 4) - 0.22, wifiPoint);
  hover(tl, rowOf("list", "wifi"), b4 - 0.25, b4 + 0.1);
  cursor.click(tl, b4, wifi, wifiPoint);
  crossfade(tl, hero, "list", "pin", b4 + 0.05, 0.18);
  sfx("pop-medium-in", b4 + 0.1, -5);

  ["pin-1", "pin-2", "pin-3", "pin-typed"].forEach((state, i) => {
    const at = bar(4, 2 + i * 0.5);

    hero.show(tl, state, at);
    sfx("keyboard-letter-soft", at, -4);
  });

  cursor.move(tl, bar(4, 3.5) + 0.05, bar(4, 4) - bar(4, 3.5) - 0.12, unlockPoint);
  cursor.click(tl, bar(4, 4), boxOf(hero.find("pin-typed", ".modal__foot .btn--primary")), unlockPoint);
  sfx("mechanical-lock-light", bar(4, 4) + 0.02, 3);
  crossfade(tl, hero, "pin-typed", "pin-copied", bar(4, 4) + 0.1, 0.18);
  hover(tl, rowOf("pin-copied", "wifi"), bar(4, 4) + 0.1, bar(5) - 0.3);
  punch(tl, bar(4, 4), 4, 0.3);
  const pinBox = boxOf(hero.find("pin", ".modal__element"));

  move(tl, b4 - 0.1, 1.2, view(1320, { ty: toWorld({ x: 0, y: pinBox.y + pinBox.height / 2 }).y, ry: -5, rx: 2 }), "clave");
  caption(tl, "PIN-locked.\n*Encrypted.*", { x: CAPTION_X, y: toWorld({ x: 0, y: pinBox.y + pinBox.height / 2 }).y, first: b4 + 0.05, second: bar(4, 3), out: bar(5) - 0.25, size: 104, fit: FIT });

  // ——— Bar 5, the melody: a clip's menu, Copy as, Pretty JSON. ———
  const b5 = bar(5);
  const config = mainOf("list", "config");
  const configPoint = { x: config.x + config.width * 0.48, y: config.y + config.height / 2 };
  const item = (state, label) => [...hero.states[state].querySelectorAll(".menu__item")].find(element => element.textContent.trim() === label);
  const copyAsPoint = centerOf(item("menu-config-base", "Copy as"));
  const jsonItem = item("menu-config", "Pretty JSON");
  const jsonPoint = centerOf(jsonItem);

  hero.show(tl, "list", b5 - 0.32);
  cursor.move(tl, bar(4, 4) + 0.25, b5 - bar(4, 4) - 0.35, configPoint);
  cursor.click(tl, b5, undefined, undefined);
  hero.show(tl, "menu-config-base", b5 + 0.03);
  sfx("pop-small-in", b5 + 0.05, -6);
  cursor.move(tl, b5 + 0.15, bar(5, 2) - b5 - 0.2, copyAsPoint);
  hero.show(tl, "menu-config", bar(5, 2));
  sfx("pop-small-in", bar(5, 2), -8);
  cursor.move(tl, bar(5, 2) + 0.12, bar(5, 3) - bar(5, 2) - 0.2, jsonPoint);
  tl.set(jsonItem, { backgroundColor: tokenColor(jsonItem, "hsl(var(--color-primary-hsl), var(--l93))") }, bar(5, 2.6));
  cursor.click(tl, bar(5, 3), boxOf(jsonItem), jsonPoint);
  hero.show(tl, "list", bar(5, 3) + 0.1);
  move(tl, b5 - 0.15, 1.1, view(1400, { ty: HERO.y - 20, ry: -6, rx: 0 }), "clave");
  pretty(tl, toWorld(configPoint), bar(5, 3) + 0.06, bar(6) + 0.15);
  caption(tl, "Copy it\n*your way.*", { x: CAPTION_X, y: HERO.y - 250, first: b5 + 0.05, second: bar(5, 2), out: bar(6) - 0.25, size: 104, fit: FIT });

  // ——— Bar 6: a drag, on the extension's spring. ———
  const b6 = bar(6);
  const items = [...hero.states.custom.querySelectorAll(".clips-item")];
  const ids = items.map(element => element.querySelector("[data-clip-id]").dataset.clipId);
  const dragged = items[ids.indexOf("config")];
  const passed = [items[ids.indexOf("reply")], items[ids.indexOf("teal")]];
  const step = boxOf(items[1]).y - boxOf(items[0]).y;
  const grip = point("custom", "[data-clip-id=\"config\"] .clip__badge");

  hero.show(tl, "custom", b6 - 0.3);
  cursor.fade(tl, bar(5, 4) + 0.1);
  cursor.move(tl, bar(5, 4), b6 - bar(5, 4) - 0.1, grip);
  cursor.click(tl, b6, undefined, undefined);
  tl.set(dragged, { zIndex: 2, position: "relative" }, b6);
  tl.to(dragged, { scale: 1.035, boxShadow: "0 1px 2px rgba(45, 50, 80, 0.06), 0 8px 22px -10px rgba(45, 50, 80, 0.22), 0 6px 18px 0 rgba(0, 0, 0, 0.2)", duration: 0.4, ease: spring }, b6);
  sfx("click-latch-soft", b6, -2);

  const lift = bar(6, 1.6);
  const land = bar(6, 3.3);

  tl.to(dragged, { y: -2 * step, duration: land - lift, ease: "power2.inOut" }, lift);
  tl.to(cursor.state, { y: grip.y - 2 * step, duration: land - lift, ease: "power2.inOut" }, lift);
  passed.forEach((element, i) => tl.to(element, { y: step, duration: 0.42, ease: spring }, lift + (land - lift) * (0.35 + i * 0.4)));
  sfx("swish-soft", lift + 0.3, -8);
  tl.to(dragged, { scale: 1, boxShadow: "0 0 0 rgba(0, 0, 0, 0)", duration: 0.42, ease: spring }, land + 0.05);
  sfx("impact-light-soft", land + 0.05, -2);
  hero.show(tl, "list-after", bar(7) - 0.35);
  move(tl, b6 - 0.2, 1.4, view(1400, { ty: toWorld(grip).y - step, ry: -6, rx: 7 }), "clave");
  caption(tl, "Drag it\n*into place.*", { x: CAPTION_X, y: toWorld(grip).y - step, first: b6 + 0.25, second: land, out: bar(7) - 0.25, size: 104, fit: FIT });

  // ——— Bar 7: a snippet asks for a name, fills in the date, and is copied. ———
  const b7 = bar(7);
  const reply = mainOf("list-after", "reply");
  const replyPoint = { x: reply.x + reply.width * 0.4, y: reply.y + reply.height / 2 };
  const copyButton = hero.find("snippet-typed", ".modal__foot .btn");
  const copyPoint = centerOf(copyButton);

  cursor.move(tl, bar(6, 4), b7 - bar(6, 4) - 0.1, replyPoint);
  hover(tl, rowOf("list-after", "reply"), b7 - 0.3, b7 + 0.1);
  cursor.click(tl, b7, reply, replyPoint);
  crossfade(tl, hero, "list-after", "snippet", b7 + 0.05, 0.18);
  sfx("pop-medium-in", b7 + 0.1, -5);

  ["snippet-1", "snippet-2", "snippet-3", "snippet-typed"].forEach((state, i) => {
    const at = bar(7, 2) + i * 0.15;

    hero.show(tl, state, at);
    sfx("keyboard-letter-soft", at, -3);
  });

  cursor.move(tl, bar(7, 3), bar(7, 4) - bar(7, 3) - 0.1, copyPoint);
  cursor.click(tl, bar(7, 4), boxOf(copyButton), copyPoint);
  sfx("notification-message-out-soft", bar(7, 4) + 0.05, -4);
  const fillBox = boxOf(hero.find("snippet", ".modal__element"));

  move(tl, b7 - 0.15, 1.2, view(1320, { ty: toWorld({ x: 0, y: fillBox.y + fillBox.height / 2 }).y, ry: -4, rx: 0 }), "clave");
  caption(tl, "Snippets\n*fill themselves.*", { x: CAPTION_X, y: toWorld({ x: 0, y: fillBox.y + fillBox.height / 2 }).y, first: b7 + 0.05, second: bar(7, 2.5), out: bar(8) - 0.3, size: 104, fit: FIT });
  cursor.fade(tl, bar(7, 4) + 0.3, false);

  // Bars 8 and 9 are on a web page (web.js); the popup waits, dimmed by distance.
  hero.show(tl, "list-after", bar(8) - 0.1);

  // ——— Bar 10: the QR code, scanned by a phone. ———
  const b10 = bar(10);

  hero.show(tl, "qr", b10 - 0.05);
  phone(tl, hero, b10);
  caption(tl, "To your phone,\n*in a scan.*", { x: CAPTION_X, y: HERO.y - 420, first: b10 + 0.05, second: bar(10, 3), out: bar(11) - 0.25, size: 100, fit: FIT });

  const note = body(html(`<div class="note light">Synced through your browser. No sign-up.</div>`), { y: HERO.y - 260, opacity: 0, dof: false });

  note.x = CAPTION_X - note.el.offsetWidth / 2;
  jump(tl, note, bar(10, 3.5), { opacity: 1, dy: 16 }, { dy: 0, duration: 0.5, ease: "clave" });
  tl.to(note, { opacity: 0, duration: 0.3 }, bar(11) - 0.25);

  // ——— Bar 11: dark, then the languages, faster and faster; Arabic turns it around, right to left, and rests. ———
  const b11 = bar(11);

  hero.show(tl, "list-after", b11 - 0.2);
  wipe(tl, hero, "list-after", "list-dark", b11);
  sfx("whoosh-medium-soft", b11 - 0.1, -4);

  const languages = [["dark-fr", "Français"], ["dark-es", "Español"], ["dark-de", "Deutsch"], ["dark-it", "Italiano"], ["dark-pt_BR", "Português"], ["dark-ar", "العربية"]];
  const labels = languages.map(([, name]) => body(html(`<div class="language light">${name}</div>`), { y: HERO.y + 200, opacity: 0, dof: false }));

  for (const label of labels) {
    label.x = CAPTION_X - label.el.offsetWidth / 2;
  }

  // On beat 2, then the half beat, then sixteenths, landing Arabic on 3½ to rest through the quiet 4th.
  const beats = [2, 2.5, 2.75, 3, 3.25, 3.5];

  languages.forEach(([state, name], i) => {
    const at = bar(11, beats[i]);
    const last = i === languages.length - 1;

    if (last) {
      // A quarter turn, and back the other way round.
      tl.to(h, { ry: 90, duration: 0.11, ease: "power2.in" }, at - 0.11);
      tl.set(h, { ry: -90 }, at);
      tl.to(h, { ry: 0, duration: 0.3, ease: "settle" }, at);
      sfx("swish-soft", at - 0.05, -6);
    }

    hero.show(tl, state, at);
    jump(tl, labels[i], at, { opacity: 1, dy: 14 }, { dy: 0, duration: 0.25, ease: "clave" });
    tl.set(labels[i], { opacity: 0 }, last ? bar(12) - 0.2 : bar(11, beats[i + 1]));
    sfx("click-tap-soft", at, -6);
    void name;
  });

  move(tl, b11 - 0.25, 1.2, view(1560, { ty: HERO.y - 10, ry: -6, rx: 2 }), "clave");
  caption(tl, "Light or dark.\n*Seven languages.*", { x: CAPTION_X, y: HERO.y - 60, first: b11 + 0.05, second: bar(11, 2), out: bar(12) - 0.2, size: 96, fit: FIT });
  tl.to(h, { opacity: 0, duration: 0.4, ease: "power1.in" }, bar(12) + 0.1);

  void camera;
  void ripple;
  void gsap;
}

/**
 * Copies of a state, each changed: the PIN as it's typed, say.
 *
 * @param {Hero} hero The popup.
 * @param {string} from The state copied.
 * @param {Array<string>} names The copies' names.
 * @param {(copy: HTMLElement, index: number) => void} change What's changed in each.
 */
function derive(hero, from, names, change) {
  names.forEach((name, i) => {
    const copy = hero.states[from].cloneNode(true);

    copy.dataset.screen = name;
    change(copy, i);
    hero.states[from].before(copy);
    hero.states[name] = copy;
  });
}

/**
 * The text nodes of an element.
 *
 * @param {HTMLElement} root The element.
 * @returns {Array<Text>} Its text nodes.
 */
function walk(root) {
  const nodes = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

  while (walker.nextNode()) {
    nodes.push(walker.currentNode);
  }

  return nodes;
}

/**
 * One state fading in over another, then left alone.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {Hero} hero The popup.
 * @param {string} from The state shown.
 * @param {string} to The state coming in.
 * @param {number} at When.
 * @param {number} duration How long.
 */
function crossfade(tl, hero, from, to, at, duration) {
  const incoming = hero.states[to];

  jump(tl, incoming, at, { display: "block", zIndex: 1, opacity: 0 }, { opacity: 1, duration, ease: "power1.out" });
  tl.set(incoming, { zIndex: "" }, at + duration);
  hero.show(tl, to, at + duration);
  void from;
}

/**
 * The extension's morph: a card grows from one box into another (a row into its dialog), as the
 * popup does it.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {Hero} hero The popup.
 * @param {{ x: number, y: number, width: number, height: number }} from Where it starts.
 * @param {{ x: number, y: number, width: number, height: number }} to Where it ends.
 * @param {number} at When.
 * @param {number} duration How long.
 */
function morph(tl, hero, from, to, at, duration) {
  const card = html(`<div class="morph"></div>`);

  hero.over.prepend(card);
  gsap.set(card, { left: from.x, top: from.y, width: from.width, height: from.height, opacity: 0 });
  tl.set(card, { opacity: 1, left: from.x, top: from.y, width: from.width, height: from.height, borderRadius: from.height > 100 ? 14 : 0 }, at);
  tl.to(card, { left: to.x, top: to.y, width: to.width, height: to.height, borderRadius: to.height > 100 ? 14 : 0, duration, ease: "settle" }, at);
  tl.to(card, { opacity: 0, duration: 0.14 }, at + duration - 0.06);
}

/**
 * The JSON, copied pretty: its one line lifts out of the row, large, and breaks into its lines.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {{ x: number, y: number }} from Where it lifts from, in the world.
 * @param {number} at When.
 * @param {number} out When it leaves.
 */
function pretty(tl, from, at, out) {
  const lines = ["{", "  <k>\"name\"</k>: <s>\"clave\"</s>,", "  <k>\"sync\"</k>: <b>true</b>,", "  <k>\"pin\"</k>: <s>\"1234\"</s>", "}"];
  const card = html(`<div class="code"><div class="code__one">{"name":"clave","sync":true,"pin":"1234"}</div><div class="code__lines">${lines.map(line => `<div class="code__line">${line.replaceAll("<k>", "<span class=\"code__k\">").replaceAll("<s>", "<span class=\"code__s\">").replaceAll("<b>", "<span class=\"code__b\">").replaceAll(/<\/[ksb]>/g, "</span>")}</div>`).join("")}</div></div>`);
  const spot = { x: CAPTION_X - 330, y: HERO.y + 150 };
  const b = body(card, { x: spot.x, y: spot.y, z: 180, opacity: 0, dof: false });
  const one = card.querySelector(".code__one");
  const each = [...card.querySelectorAll(".code__line")];

  const split = at + 0.3;

  jump(tl, b, at, { opacity: 1, scale: 0.4, x: from.x - 120, y: from.y }, { scale: 1, x: spot.x, y: spot.y, duration: 0.4, ease: "clave" });
  tl.set(each, { opacity: 0 }, 0);
  tl.to(one, { opacity: 0, duration: 0.1 }, split);
  tl.fromTo(each, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.35, ease: "settle", stagger: 0.05, immediateRender: false }, split);
  sfx("zip-in-soft", split, -6);
  tl.to(b, { opacity: 0, blur: 10, dy: -30, duration: 0.3, ease: "power2.in" }, out);
}

/**
 * Dark comes over the light popup, wiped across.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {Hero} hero The popup.
 * @param {string} from The light state.
 * @param {string} to The dark one.
 * @param {number} at When.
 */
function wipe(tl, hero, from, to, at) {
  const incoming = hero.states[to];

  tl.set(incoming, { display: "block", zIndex: 1, clipPath: "polygon(0% 0%, 0% 0%, -40% 100%, -40% 100%)" }, at - 0.01);
  tl.to(incoming, { clipPath: "polygon(0% 0%, 140% 0%, 100% 100%, -40% 100%)", duration: 0.45, ease: "power3.inOut" }, at);
  tl.set(incoming, { zIndex: "", clipPath: "none" }, at + 0.46);
  hero.show(tl, to, at + 0.46);
  void from;
}

/**
 * A phone comes up beside the popup, its camera on the QR code, and finds the clip.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 * @param {Hero} hero The popup.
 * @param {number} at When the bar starts.
 */
function phone(tl, hero, at) {
  // In front of the popup's left side, turned toward its QR code, under the caption.
  const SPOT = { x: HERO.x - 660, y: HERO.y + 360 };

  const device = html(`
    <div class="phone">
      <div class="phone__screen">
        <div class="phone__view"><div class="phone__qr"></div><div class="phone__scan"></div><div class="phone__corners"></div></div>
        <div class="phone__found"><span class="phone__dot"></span><span>figma.com/file/q3-roadmap</span></div>
      </div>
      <div class="phone__island"></div>
    </div>`);
  const qr = hero.find("qr", ".qr__code").cloneNode(true);

  // Its colors came from the popup's styles, which don't reach this copy.
  qr.querySelector(".qr__light").setAttribute("fill", "#ffffff");
  qr.querySelector(".qr__dark").setAttribute("fill", "#2d3250");
  device.querySelector(".phone__qr").append(qr);

  const p = body(device, { x: SPOT.x, y: SPOT.y, z: 300, ry: 20, rz: -5, opacity: 0, dof: false });
  const scan = device.querySelector(".phone__scan");
  const found = device.querySelector(".phone__found");

  move(tl, at - 0.2, 1.3, view(1650, { ty: HERO.y + 40, ry: -5, rx: 2 }), "clave");
  jump(tl, p, bar(10, 2) - 0.1, { opacity: 1, x: SPOT.x - 500, y: SPOT.y + 700, rz: -24 }, { x: SPOT.x, y: SPOT.y, rz: -5, duration: 0.6, ease: "clave" });
  sfx("whoosh-fast-soft", bar(10, 2), -5);
  tl.set(scan, { opacity: 0, yPercent: 0 }, 0);
  jump(tl, scan, bar(10, 2.5), { opacity: 1, yPercent: 0 }, { yPercent: 900, duration: 0.5, ease: "power1.inOut" });
  tl.to(scan, { opacity: 0, duration: 0.1 }, bar(10, 3) + 0.05);
  tl.set(found, { opacity: 0 }, 0);
  jump(tl, found, bar(10, 3), { opacity: 1, y: 30, scale: 0.9 }, { y: 0, scale: 1, duration: 0.45, ease: "settle" });
  sfx("shimmer-short-soft", bar(10, 3), -4);
  tl.to(p, { y: SPOT.y + 900, opacity: 0, duration: 0.4, ease: "power2.in" }, bar(11) - 0.3);
}
