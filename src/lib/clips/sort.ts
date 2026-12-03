import type { TClip } from "./model";
import type { TSort } from "./settings";

import { compareClips } from "./model";



type TSortable = Pick<TClip, "id" | "title" | "content" | "sensitive" | "createdAt" | "pinned" | "order" | "usedAt" | "uses">;

/** The room left between two places in the user's own order, for clips moved later. */
const ORDER_STEP = 1_024;

/**
 * Where a clip sits in the user's own order: where it was moved, or else by
 * when it was saved, newest first, so that order starts out as the newest-first one.
 *
 * @param clip The clip.
 * @returns Its place; lower comes first.
 */
export function orderKey(clip: Pick<TClip, "order" | "createdAt">): number {
  return clip.order ?? -clip.createdAt;
}

/**
 * The name a clip sorts by alphabetically: its title, else its content (not a sensitive one's).
 *
 * @param clip The clip.
 * @returns The name.
 */
function nameOf(clip: Pick<TClip, "title" | "content" | "sensitive">): string {
  return clip.title.length > 0 ? clip.title : clip.sensitive ? "" : clip.content;
}

const COMPARE: Record<TSort, (a: TSortable, b: TSortable) => number> = {
  newest: compareClips,
  oldest: (a, b) => -compareClips(a, b),
  used: (a, b) => (b.usedAt ?? 0) - (a.usedAt ?? 0) || compareClips(a, b),
  frequent: (a, b) => b.uses - a.uses || (b.usedAt ?? 0) - (a.usedAt ?? 0) || compareClips(a, b),
  title: (a, b) => nameOf(a).localeCompare(nameOf(b), undefined, { sensitivity: "base", numeric: true }) || compareClips(a, b),
  custom: (a, b) => orderKey(a) - orderKey(b) || compareClips(a, b),
};

/**
 * Orders clips for the list: pinned ones first, each group in the order picked.
 *
 * @param clips The clips.
 * @param sort The order.
 * @returns The clips, ordered.
 */
export function sortClips<T extends TSortable>(clips: ReadonlyArray<T>, sort: TSort): Array<T> {
  const compare = COMPARE[sort];

  return [...clips].sort((a, b) => Number(b.pinned) - Number(a.pinned) || compare(a, b));
}

/**
 * Tells whether clips can be moved by hand in an order: the user's own, or the
 * newest-first one (which the user's own starts out as).
 *
 * @param sort The order.
 * @returns Whether they can.
 */
export function canReorder(sort: TSort): boolean {
  return sort === "custom" || sort === "newest";
}

/**
 * Works out where a clip moved to a new spot in its group lands in the user's own order.
 *
 * @param group The clips of its group (pinned, or not), in the order shown, the moved one included.
 * @param id The clip moved.
 * @param index Where it goes in the group, counted without it.
 * @returns The new place of each clip that has to change: the moved one alone, or the whole group
 * renumbered when there's no room left between its new neighbors.
 */
export function placeBetween(group: ReadonlyArray<Pick<TClip, "id" | "order" | "createdAt">>, id: string, index: number): Map<string, number> {
  const others = group.filter(clip => clip.id !== id);
  const at = Math.max(0, Math.min(index, others.length));
  const before = at > 0 ? orderKey(others[at - 1]!) : null;
  const after = at < others.length ? orderKey(others[at]!) : null;
  const place = before === null
    ? (after === null ? 0 : after - ORDER_STEP)
    : (after === null ? before + ORDER_STEP : (before + after) / 2);

  if (place !== before && place !== after) {
    return new Map([[id, place]]);
  }

  // Too close to tell apart: the group gets evenly spaced places, the moved clip among them.
  const moved = group.find(clip => clip.id === id);
  const sequence = moved === undefined ? others : [...others.slice(0, at), moved, ...others.slice(at)];

  return new Map(sequence.map((clip, position) => [clip.id, (position + 1) * ORDER_STEP]));
}
