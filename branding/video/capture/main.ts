// The capture page: the extension's real popup, on the trailer's clips, for scripts/capture.js to put
// in each state the trailer shows and copy as it is drawn (its markup and styles).

import type { TClip } from "~/lib/clips/model";
import type { TSort } from "~/lib/clips/settings";

import { mount, unmount } from "svelte";
import { i18n } from "#i18n";

import { applyLocale } from "~/lib/direction";

import Popup from "./popup.svelte";
import { CLIPS, scene } from "./scene";

import "@fontsource/open-sans/300.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/700.css";
import "~/style/main.scss";



const target = document.getElementById("app");
let popup: ReturnType<typeof mount> | null = null;

/** What the capture script can set before a popup is mounted. */
type TSetup = {
  /** "light" or "dark". */
  theme?: string;
  /** A language code: en, fr, es, de, it, pt_BR or ar. */
  locale?: string;
  /** Sensitive clips need the PIN. */
  locked?: boolean;
  /** The list's order. */
  sort?: TSort;
  /** The clips, by ID, from the trailer's. */
  only?: Array<string>;
  /** Changes to some clips, by ID. */
  patch?: Record<string, Partial<TClip>>;
};

/**
 * Mounts the popup afresh, as set up.
 *
 * @param setup The scene.
 */
function show(setup: TSetup = {}): void {
  if (popup !== null) {
    void unmount(popup);
  }

  document.documentElement.dataset.theme = setup.theme ?? "light";
  (i18n as unknown as { setLocale: (locale: string) => void }).setLocale(setup.locale ?? "en");
  applyLocale(document.documentElement, i18n.t("meta.lang"), i18n.t("meta.dir"));

  const clips = setup.only === undefined ? [...CLIPS] : setup.only.map(id => CLIPS.find(clip => clip.id === id)!);

  scene.clips = clips.map(clip => ({ ...clip, ...setup.patch?.[clip.id] }));
  scene.locked = setup.locked ?? true;
  scene.sort = setup.sort ?? "newest";
  popup = mount(Popup, { target: target! });
}

(window as unknown as { capture: { show: typeof show } }).capture = { show };
show();
