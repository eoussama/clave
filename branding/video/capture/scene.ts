import type { TClip } from "~/lib/clips/model";
import type { TSort } from "~/lib/clips/settings";



const MINUTE = 60_000;

/**
 * A clip for the trailer, saved some minutes ago.
 *
 * @param id Its ID.
 * @param fields What it holds.
 * @param minutes How long ago it was saved.
 * @returns The clip.
 */
function clip(id: string, fields: Partial<TClip>, minutes: number): TClip {
  const at = Date.now() - minutes * MINUTE;

  return {
    id,
    title: "",
    content: "",
    tags: [],
    sensitive: false,
    createdAt: at,
    updatedAt: at,
    location: "sync",
    keepOnDevice: false,
    pending: false,
    pinned: false,
    order: null,
    usedAt: null,
    uses: 0,
    sealed: null,
    extra: {},
    ...fields,
  };
}

/** The trailer's clips, one of each kind, newest first. */
export const CLIPS: ReadonlyArray<TClip> = [
  clip("roadmap", { title: "Roadmap", content: "https://figma.com/file/q3-roadmap", tags: ["link", "work"], pinned: true }, 340),
  clip("teal", { title: "Brand teal", content: "#61A3BA", tags: ["color", "design"] }, 2),
  clip("reply", { title: "Quick reply", content: "Hi {?Name}, thanks! See you on {date}.", tags: ["snippet"] }, 9),
  clip("config", { title: "Config", content: "{\"name\":\"clave\",\"sync\":true,\"pin\":\"1234\"}", tags: ["code"] }, 27),
  clip("wifi", { title: "Wi-Fi", content: "c0rrect-h0rse-battery", tags: ["password", "home"], sensitive: true }, 64),
  clip("tagline", { title: "", content: "the only clipboard manager that matters", tags: [] }, 95),
  clip("maya", { title: "", content: "maya.lopez@studio.io", tags: ["email"] }, 180),
  clip("phone", { title: "Phone", content: "+1 415 555 0132", tags: ["number"] }, 1440),
];

/** The extension's version, from its package.json (set by scripts/vite.js). */
declare const __CLAVE_VERSION__: string;

export const VERSION = __CLAVE_VERSION__;

/** What the popup shows when it's mounted. */
export const scene: { clips: Array<TClip>; locked: boolean; sort: TSort } = {
  clips: [...CLIPS],
  locked: true,
  sort: "newest",
};
