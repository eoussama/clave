import type { TClip } from "./clips/model";

import { isObject } from "@eoussama/core";

import { maskContent } from "./clips/model";
import { searchClips } from "./clips/search";
import { sortClips } from "./clips/sort";



/** Where the address bar leaves what it asked the popup to show, for the popup to pick up as it opens. */
export const OMNIBOX_REQUEST = "omnibox";

/** How many clips the address bar suggests. */
export const OMNIBOX_LIMIT = 6;

/** How long the popup still honors a request from the address bar, in milliseconds. */
const REQUEST_MS = 30_000;

const CLIP_PREFIX = "clip:";

/** What the address bar asks the popup to show: a search, and the clip picked, if one was. */
export type TOmniboxRequest = { query: string; clipId: string | null; at: number };

/** The part of a storage area used here. */
export type TRequestArea = {
  get: (key: string) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (key: string) => Promise<void>;
};

/**
 * Escapes text for the address bar's suggestions, which Chrome reads as markup.
 *
 * @param text The text.
 * @returns The text, escaped.
 */
export function escapeMarkup(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;").replaceAll("'", "&apos;");
}

/**
 * The clips the address bar suggests for what was typed: their title and content, a
 * sensitive one's content hidden. Picking one carries its ID to the popup.
 *
 * @param clips The clips.
 * @param query What was typed after the keyword.
 * @param markup Whether the browser reads suggestions as markup (Chrome), so they are escaped.
 * @returns The suggestions.
 */
export function suggestClips(clips: ReadonlyArray<TClip>, query: string, markup: boolean): Array<{ content: string; description: string }> {
  return searchClips(sortClips(clips, "newest"), query).slice(0, OMNIBOX_LIMIT).map((clip) => {
    const content = (clip.sensitive ? maskContent(clip.content) : clip.content).replace(/\s+/gu, " ").trim();
    const text = clip.title.length > 0 ? `${clip.title} — ${content}` : content;

    return { content: `${CLIP_PREFIX}${clip.id}`, description: markup ? escapeMarkup(text) : text };
  });
}

/**
 * Turns what the address bar sent into a request for the popup: a clip picked, or a search.
 *
 * @param text What was entered.
 * @param now The time now.
 * @returns The request.
 */
export function omniboxRequest(text: string, now: number): TOmniboxRequest {
  return text.startsWith(CLIP_PREFIX)
    ? { query: "", clipId: text.slice(CLIP_PREFIX.length), at: now }
    : { query: text.trim(), clipId: null, at: now };
}

/**
 * Picks up a request the address bar left, once: a stale one (older than half a minute) is dropped.
 *
 * @param area Where it was left.
 * @param now The time now.
 * @returns The request, or `null`.
 */
export async function takeOmniboxRequest(area: TRequestArea, now: number): Promise<TOmniboxRequest | null> {
  const stored = (await area.get(OMNIBOX_REQUEST))[OMNIBOX_REQUEST];

  if (stored === undefined) {
    return null;
  }

  await area.remove(OMNIBOX_REQUEST);

  if (!isObject(stored) || typeof stored.query !== "string" || typeof stored.at !== "number" || now - stored.at > REQUEST_MS) {
    return null;
  }

  return { query: stored.query, clipId: typeof stored.clipId === "string" ? stored.clipId : null, at: stored.at };
}
