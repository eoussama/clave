// Clave's interface, rebuilt in HTML and CSS (src/ui.css) after the extension's components, with its
// own tokens and icons. The class names follow the components' (`clip__badge`, `add__box`...), so a
// change to a component is easy to carry over.

import { icon } from "./tokens.js";



/** The icon on each kind of clip's tile (clip-item.svelte). */
const KIND_ICONS = { email: "mail", link: "link", number: "numbers", password: "key", text: "subject", locked: "lock" };

/**
 * An element from markup.
 *
 * @param {string} html The markup, one root element.
 * @returns {HTMLElement} The element.
 */
export function html(html) {
  const template = document.createElement("template");

  template.innerHTML = html.trim();

  return template.content.firstElementChild;
}

/**
 * Escapes text for markup.
 *
 * @param {string} text The text.
 * @returns {string} The escaped text.
 */
function escape(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/**
 * @typedef {object} TClip
 * @property {"email" | "link" | "number" | "password" | "text" | "locked"} kind What it holds.
 * @property {string} content Its content (masked when locked).
 * @property {string} [title] Its title.
 * @property {Array<string>} [tags] Its tags.
 * @property {string} [age] How long ago it was saved.
 * @property {boolean} [device] Kept on this device only.
 */

/**
 * The tile that leads a clip's row, in the color of what it holds.
 *
 * @param {TClip["kind"]} kind What the clip holds.
 * @returns {string} Its markup.
 */
export function badge(kind) {
  return `<span class="clip__badge clip__badge--${kind}">${icon(KIND_ICONS[kind])}</span>`;
}

/**
 * A clip's row (clip-item.svelte).
 *
 * @param {TClip} clip The clip.
 * @returns {HTMLElement} The row.
 */
export function clipRow(clip) {
  const tags = (clip.tags ?? []).map(tag => `<span class="clip__tag">${escape(tag)}</span>`).join("");
  const head = clip.title || tags
    ? `<span class="clip__head">${clip.device ? `<span class="clip__device">${icon("smartphone")}</span>` : ""}${clip.title ? `<span class="clip__title">${escape(clip.title)}</span>` : ""}${tags}</span>`
    : "";

  return html(`
    <div class="clip${clip.kind === "locked" ? " clip--sensitive" : ""}">
      <span class="clip__main">
        ${badge(clip.kind)}
        <span class="clip__info">${head}<span class="clip__content">${escape(clip.content)}</span></span>
      </span>
      <time class="clip__age">${escape(clip.age ?? "now")}</time>
      <span class="clip__controls">
        <span class="clip__control">${icon("openInFull")}</span>
        <span class="clip__control">${icon("contentCopy")}</span>
      </span>
    </div>`);
}

/**
 * A clip on its own: its row on a card, to float through space. Like the popup, it is drawn at twice
 * its size (CSS zoom, which would also double a transform: so the zoom is inside, the position outside).
 *
 * @param {TClip} clip The clip.
 * @returns {HTMLElement} The chip.
 */
export function chip(clip) {
  const frame = html(`<div class="frame"><div class="chip"></div></div>`);

  frame.firstElementChild.append(clipRow(clip));

  return frame;
}

/**
 * A key, drawn like the extension's `kbd`.
 *
 * @param {string} label What's on it.
 * @returns {HTMLElement} The key.
 */
export function keycap(label) {
  return html(`<kbd class="key"><span class="key__top">${escape(label)}</span></kbd>`);
}

/**
 * The popup (App.svelte): its head, the new clip action, the list with its search, and its foot.
 *
 * @param {object} options What it shows.
 * @param {Array<TClip>} options.clips The clips, in order.
 * @param {string} options.logo The logo's address.
 * @returns {HTMLElement} The popup.
 */
export function popup({ clips, logo }) {
  const root = html(`
    <div class="frame"><div class="popup">
      <header class="head">
        <div class="brand">
          <div class="brand__logo"><img src="${logo}" alt=""></div>
          <div class="brand__info"><h1 class="brand__name">Clave</h1><div class="brand__tagline">The only clipboard manager that matters.</div></div>
        </div>
        <div class="head__controls">
          <span class="btn">${icon("cloudDone")}</span>
          <span class="btn">${icon("settings")}</span>
          <span class="btn">${icon("keyboard")}</span>
        </div>
      </header>
      <main class="body">
        <div class="add"><div class="add__box"><span class="add__message">Save a new clip...</span><span class="add__icon">${icon("add")}</span></div></div>
        <div class="clips-list">
          <div class="search"><span class="search__icon">${icon("search")}</span><span class="search__input"><span class="search__placeholder">Search...</span></span></div>
          <ul class="clips-items"></ul>
        </div>
      </main>
      <footer class="foot">Clave • v1.0.0</footer>
    </div></div>`);
  const list = root.querySelector(".clips-items");

  for (const clip of clips) {
    const item = document.createElement("li");

    item.className = "clips-item";
    item.append(clipRow(clip));
    list.append(item);
  }

  return root;
}
