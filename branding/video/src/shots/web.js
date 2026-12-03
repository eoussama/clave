// Bars 8 and 9, on a web page: a field's right-click menu pastes a clip (Clave ▸ Paste a Clip ▸, the
// clips as the extension offers them: the pinned one, then the newest, none sensitive); then, in the
// address bar, "clave" and a space search the clips, and Enter picks one. The browser is drawn here;
// its menus and suggestions carry the extension's own words (src/locales/en.yml, src/lib/omnibox.ts).

import gsap from "gsap";

import { body, jump, move } from "../lib/camera.js";
import { sfx } from "../lib/sound.js";
import { effect } from "../lib/time.js";
import { LOGO } from "../lib/tokens.js";
import { caption } from "../lib/type.js";
import { html } from "../lib/ui.js";
import { bar } from "../score.js";



/** Where the window stands in the world, left of the popup. */
const WINDOW = { x: -2900, y: 40, width: 760, height: 470, scale: 2 };

/** What the paste menu offers: the pinned clip, then the newest, none sensitive (paste-menu.ts). */
const PASTE_CHOICES = ["Roadmap", "Brand teal", "Quick reply", "Config", "the only clipboard manager that matt…", "maya.lopez@studio.io", "Phone"];

/**
 * The browser window and its page.
 *
 * @returns {HTMLElement} The window.
 */
function browserWindow() {
  return html(`
    <div class="browser-frame">
      <div class="browser">
        <div class="browser__tabs">
          <div class="tab"><span class="tab__icon"></span><span class="tab__title">New message · Mail</span><span class="tab__close">✕</span></div>
          <span class="tab__new">+</span>
        </div>
        <div class="browser__bar">
          <span class="nav">‹</span><span class="nav">›</span><span class="nav nav--reload">↻</span>
          <div class="omnibox">
            <span class="omnibox__icon">⚲</span>
            <span class="omnibox__chip"><img src="${LOGO}" alt="">Clave</span>
            <span class="omnibox__url">mail.example.com/compose</span>
            <span class="omnibox__typed"></span><span class="omnibox__caret"></span>
          </div>
          <span class="browser__ext"><img src="${LOGO}" alt=""></span>
          <span class="browser__avatar"></span>
        </div>
        <div class="browser__page">
          <div class="mail">
            <div class="mail__title">New message</div>
            <div class="mail__field"><span class="mail__label">To</span><span class="mail__input"><span class="mail__value"></span><span class="mail__caret"></span></span></div>
            <div class="mail__field"><span class="mail__label">Subject</span><span class="mail__input">Roadmap review</span></div>
            <div class="mail__body">Hi Maya,<br><br>Here's where Q3 stands. Could you look it over before Friday?<br><br>Thanks!</div>
            <div class="mail__send">Send</div>
          </div>
        </div>
        <div class="suggest">
          <div class="suggest__row suggest__row--default"><span class="suggest__icon"><img src="${LOGO}" alt=""></span><span class="suggest__text">road <span class="suggest__dim">– Search your clips, then press Enter to open Clave on them</span></span></div>
          <div class="suggest__row"><span class="suggest__icon"><img src="${LOGO}" alt=""></span><span class="suggest__text"><b>Road</b>map — https://figma.com/file/q3-<b>road</b>map</span></div>
          <div class="suggest__row"><span class="suggest__icon"><img src="${LOGO}" alt=""></span><span class="suggest__text">Config — {"name":"clave","sync":true,"pin":"1234"}</span></div>
        </div>
        <div class="cmenu cmenu--main">
          <div class="cmenu__item cmenu__item--off">Undo</div><div class="cmenu__item cmenu__item--off">Redo</div><div class="cmenu__sep"></div>
          <div class="cmenu__item cmenu__item--off">Cut</div><div class="cmenu__item cmenu__item--off">Copy</div><div class="cmenu__item">Paste</div><div class="cmenu__item">Select all</div><div class="cmenu__sep"></div>
          <div class="cmenu__item cmenu__item--clave"><img src="${LOGO}" alt="">Clave<span class="cmenu__more">›</span></div><div class="cmenu__sep"></div>
          <div class="cmenu__item">Inspect</div>
        </div>
        <div class="cmenu cmenu--sub">
          <div class="cmenu__item">Save as Clip</div>
          <div class="cmenu__item cmenu__item--paste">Paste a Clip<span class="cmenu__more">›</span></div>
        </div>
        <div class="cmenu cmenu--clips">${PASTE_CHOICES.map(choice => `<div class="cmenu__item">${choice}</div>`).join("")}</div>
        <svg class="cursor web-cursor" viewBox="0 0 28 32" width="28" height="32"><path d="M3 2 L3 25 L9.2 19.6 L13.4 29 L17.6 27.1 L13.5 18 L22 18 Z" /></svg>
      </div>
    </div>`);
}

/**
 * Text typed into an element, a letter at each time given.
 *
 * @param {HTMLElement} element Where.
 * @param {string} text What.
 * @param {Array<number>} times When each letter comes.
 */
function typeAt(element, text, times) {
  effect((t) => {
    element.textContent = text.slice(0, times.filter(at => t >= at).length);
  });
}

/**
 * Builds the web page shots.
 *
 * @param {gsap.core.Timeline} tl The timeline.
 */
export function build(tl) {
  const frame = browserWindow();
  const w = body(frame, { x: WINDOW.x, y: WINDOW.y, opacity: 0, dof: false });
  const $ = selector => frame.querySelector(selector);
  const [main, sub, clips] = [$(".cmenu--main"), $(".cmenu--sub"), $(".cmenu--clips")];
  const pointer = { x: 560, y: 420, press: 1 };
  const cursor = $(".web-cursor");

  effect(() => {
    cursor.style.transform = `translate(${pointer.x - 3}px, ${pointer.y - 2}px) scale(${pointer.press})`;
  });

  // Where things are in the window, in its own pixels (measured before anything moves).
  const browserBox = $(".browser").getBoundingClientRect();
  const local = (element) => {
    const box = element.getBoundingClientRect();
    const scale = browserBox.width / WINDOW.width;

    return { x: (box.left - browserBox.left) / scale, y: (box.top - browserBox.top) / scale, width: box.width / scale, height: box.height / scale };
  };
  const middle = (element) => {
    const box = local(element);

    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const input = local($(".mail__input"));
  const field = { x: input.x + 30, y: input.y + input.height / 2 };

  gsap.set(main, { left: field.x + 2, top: field.y + 4 });

  const claveItem = local($(".cmenu__item--clave"));

  gsap.set(sub, { left: claveItem.x + claveItem.width - 4, top: claveItem.y - 6 });

  const pasteItem = local($(".cmenu__item--paste"));

  gsap.set(clips, { left: pasteItem.x + pasteItem.width - 4, top: pasteItem.y - 6 });

  for (const menu of [main, sub, clips]) {
    tl.set(menu, { opacity: 0, scale: 0.97, transformOrigin: "0 0" }, 0);
  }

  tl.set([$(".omnibox__chip"), $(".suggest"), $(".omnibox__typed")], { display: "none" }, 0);
  // The page's field has the caret until the address bar is clicked.
  tl.set($(".omnibox__caret"), { opacity: 0 }, 0);
  tl.set($(".mail__caret"), { opacity: 0 }, bar(9) - 0.08);
  tl.set($(".omnibox__caret"), { opacity: 1 }, bar(9) - 0.08);

  // ——— Bar 8: right-click, Clave, Paste a Clip, the email. ———
  const b8 = bar(8);
  const press = (at) => {
    tl.to(pointer, { press: 0.82, duration: 0.06 }, at - 0.06);
    tl.to(pointer, { press: 1, duration: 0.18 }, at);
    sfx("click-tap-soft", at, -4);
  };
  const glide = (at, duration, to) => tl.to(pointer, { ...to, duration, ease: "power3.inOut" }, at);

  tl.set(w, { opacity: 1 }, bar(7, 4));
  move(tl, bar(7, 4) + 0.25, b8 - bar(7, 4) - 0.05, { tx: WINDOW.x + 40, ty: WINDOW.y - 200, distance: 1750, rx: 0, ry: 6, rz: 0, aperture: 0 }, "power3.inOut");
  sfx("whoosh-medium-soft", b8 - 0.2, -3);
  glide(b8 - 0.45, 0.4, field);
  press(b8);
  jump(tl, main, b8 + 0.02, { opacity: 1, scale: 0.96 }, { scale: 1, duration: 0.15, ease: "power2.out" });

  const clave = $(".cmenu__item--clave");
  const paste = $(".cmenu__item--paste");
  const email = clips.children[5];

  glide(b8 + 0.15, bar(8, 2) - b8 - 0.2, middle(clave));
  tl.set(clave, { attr: { class: "cmenu__item cmenu__item--clave cmenu__item--on" } }, bar(8, 2) - 0.08);
  jump(tl, sub, bar(8, 2), { opacity: 1, scale: 0.96 }, { scale: 1, duration: 0.12, ease: "power2.out" });
  glide(bar(8, 2) + 0.05, 0.25, middle(paste));
  tl.set(paste, { attr: { class: "cmenu__item cmenu__item--paste cmenu__item--on" } }, bar(8, 2.5) - 0.05);
  jump(tl, clips, bar(8, 2.5), { opacity: 1, scale: 0.96 }, { scale: 1, duration: 0.12, ease: "power2.out" });
  glide(bar(8, 2.5) + 0.05, bar(8, 3) - bar(8, 2.5) - 0.12, middle(email));
  tl.set(email, { attr: { class: "cmenu__item cmenu__item--on" } }, bar(8, 3) - 0.1);
  press(bar(8, 3));
  tl.set([main, sub, clips], { opacity: 0 }, bar(8, 3) + 0.04);
  typeAt($(".mail__value"), "maya.lopez@studio.io", Array.from({ length: 20 }, () => bar(8, 3) + 0.06));
  jump(tl, $(".mail__input"), bar(8, 3) + 0.06, { backgroundColor: "rgba(97, 163, 186, 0.28)" }, { backgroundColor: "rgba(97, 163, 186, 0)", duration: 0.7, ease: "power1.out" });
  sfx("pop-small-in", bar(8, 3) + 0.06, -3);
  // Read, the caption tilts away up as the camera goes in on the menus.
  move(tl, b8 + 0.6, 1.1, { distance: 1350, tx: WINDOW.x + 60, ty: WINDOW.y + 140, ry: 3 }, "clave");
  caption(tl, "Paste a Clip\n*on any page.*", { x: WINDOW.x, y: WINDOW.y - (WINDOW.height * WINDOW.scale) / 2 - 150, align: "center", first: b8 + 0.05, second: bar(8, 1.6), out: bar(9) - 0.3, size: 96 });

  // ——— Bar 9: the address bar. ———
  const b9 = bar(9);
  const letters = [0, 1, 2, 3, 4].map(i => b9 + 0.06 + i * 0.075);
  const query = [0, 1, 2, 3].map(i => bar(9, 2.25) + i * 0.08);
  const typed = $(".omnibox__typed");

  move(tl, bar(8, 4), b9 - bar(8, 4) + 0.3, { tx: WINDOW.x - 60, ty: WINDOW.y - 330, distance: 1300, ry: 0, rx: -4 }, "clave");
  glide(bar(8, 4), 0.5, { x: 230, y: 56 });
  press(b9 - 0.08);
  tl.set($(".omnibox__url"), { display: "none" }, b9);
  tl.set(typed, { display: "inline" }, b9);
  typeAt(typed, "clave", letters);
  letters.forEach(at => sfx("keyboard-letter-soft", at, -6));
  // The space: the keyword takes hold, as a chip.
  tl.set(typed, { display: "none" }, bar(9, 2));
  tl.set($(".omnibox__chip"), { display: "inline-flex" }, bar(9, 2));
  jump(tl, $(".omnibox__chip"), bar(9, 2), { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: "settle" });
  sfx("pop-small-in", bar(9, 2), -4);

  const search = html(`<span class="omnibox__typed"></span>`);

  $(".omnibox__chip").after(search);
  typeAt(search, "road", query);
  query.forEach(at => sfx("keyboard-letter-soft", at, -6));
  tl.set($(".suggest"), { display: "block" }, bar(9, 2.5));
  jump(tl, $(".suggest"), bar(9, 2.5), { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.18, ease: "power2.out" });

  const rows = [...frame.querySelectorAll(".suggest__row")];

  tl.set(rows[0], { attr: { class: "suggest__row suggest__row--default suggest__row--on" } }, bar(9, 2.5));
  tl.set(rows[0], { attr: { class: "suggest__row suggest__row--default" } }, bar(9, 3.5));
  tl.set(rows[1], { attr: { class: "suggest__row suggest__row--on" } }, bar(9, 3.5));
  sfx("click-tap-soft", bar(9, 3.5), -6);
  sfx("keyboard-letter-soft", bar(9, 4), 0);
  tl.to(w, { opacity: 0, duration: 0.3 }, bar(10) + 0.1);
  caption(tl, "Search them\n*from the address bar.*", { x: WINDOW.x - 100, y: WINDOW.y - 470 - 150, align: "center", first: b9 + 0.05, second: bar(9, 3), out: bar(10) - 0.25, size: 84 });
}
