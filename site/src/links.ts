export type TBrowser = "chrome" | "edge" | "firefox";

/** A store set to this in `site/stores.json` shows as coming soon, with no button. */
export const SOON = "soon";

/**
 * Reads a store's entry in `site/stores.json`.
 *
 * @param entry The entry.
 * @returns The store page, or null while there's none to link to.
 */
function storePage(entry: string): string | null {
  return entry === "" || entry === SOON ? null : entry;
}

/**
 * Store pages, from `site/stores.json`. A store left as `""` there sends its
 * buttons to the GitHub release instead; one set to `"soon"` shows as coming
 * soon (Chrome, until the Chrome Web Store takes Clave).
 */
export const STORES: Record<TBrowser, string | null> = {
  chrome: storePage(__STORES__.chrome),
  edge: storePage(__STORES__.edge),
  firefox: storePage(__STORES__.firefox),
};

/**
 * Whether a browser's store is coming soon.
 *
 * @param browser The browser.
 * @returns Whether it is.
 */
export function isSoon(browser: TBrowser): boolean {
  return __STORES__[browser] === SOON;
}

export const BROWSERS: ReadonlyArray<{ id: TBrowser; name: string; store: string; note: string }> = [
  { id: "chrome", name: "Chrome", store: "Chrome Web Store", note: "And Brave, Opera, Vivaldi" },
  { id: "edge", name: "Edge", store: "Microsoft Edge Add-ons", note: "On computers and Android" },
  { id: "firefox", name: "Firefox", store: "Firefox Add-ons", note: "140 or later, Android too" },
];

/**
 * Names browsers in a sentence: "Chrome, Edge and Firefox".
 *
 * @param names The browsers' names.
 * @returns The sentence's part.
 */
function sentence(names: ReadonlyArray<string>): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * The browsers Clave can be added to now, and those coming soon, by name,
 * from `site/stores.json`: the page's wording follows it, so a store going
 * live there changes it everywhere.
 */
export const OFFERED = {
  now: sentence(BROWSERS.filter(browser => !isSoon(browser.id)).map(browser => browser.name)),
  soon: sentence(BROWSERS.filter(browser => isSoon(browser.id)).map(browser => browser.name)),
};

/** The extension's version, from package.json. */
export const VERSION = __VERSION__;
export const SITE = "https://clave.ouss.es";
export const REPO = "https://github.com/eoussama/clave";
export const RELEASE = `${REPO}/releases/latest`;
/** The privacy policy page, made from PRIVACY.md; the stores link to it. */
export const PRIVACY = "/privacy/";
/** Every component of the popup, in Storybook, built into the site. */
export const STORYBOOK = "/storybook/";
export const LICENSE = `${REPO}/blob/main/LICENSE`;
export const ISSUES = `${REPO}/issues`;
export const AUTHOR = "https://ouss.es";
/** Where to support the project: it leads to PayPal, as the repository's funding link does. */
export const TIP = "https://to.ouss.es/tip";

export const TRAILER = {
  // ▶ YOUTUBE: once the trailer is on YouTube, put its video ID here (the part
  // after "youtu.be/"), and the site plays it from YouTube, loading nothing from
  // there until the visitor presses play, instead of /trailer.mp4. Also add the
  // video to `og:video` in index.html.
  youtubeId: null as string | null,
  // The short link to share; it leads to the video.
  url: "https://to.ouss.es/clave/trailer",
  // Whether branding/video had trailer.mp4 when the site was built, and its
  // poster's URL (from poster.jpg, or else thumbnail.png), if it had one.
  video: __TRAILER__.video,
  poster: __TRAILER__.poster,
};

/** Whether there is a trailer to show, from YouTube or as a file. */
export const HAS_TRAILER = TRAILER.youtubeId !== null || TRAILER.video;

/**
 * Where a browser's install button goes.
 *
 * @param browser The browser.
 * @returns The store page, or the latest release while there's none.
 */
export function installUrl(browser: TBrowser): string {
  return STORES[browser] ?? RELEASE;
}

/**
 * Guesses the visitor's browser, to offer its button first.
 *
 * @param agent The user agent.
 * @returns The browser, or null for one Clave doesn't run in (Safari, iPhones).
 */
export function detectBrowser(agent: string): TBrowser | null {
  if (/iPhone|iPad/i.test(agent)) {
    return null;
  }

  if (/Edg(?:A|iOS)?\//.test(agent)) {
    return "edge";
  }

  if (/Firefox\//.test(agent)) {
    return "firefox";
  }

  // Chrome for Android runs no extensions.
  return /Chrome\//.test(agent) && !/Android/i.test(agent) ? "chrome" : null;
}
