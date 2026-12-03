import { isObject } from "@eoussama/core";
import { customAlphabet } from "nanoid";

import { CLIP_LIMITS } from "./limits";



/** Where a clip is stored: synced with the browser account, or on this device only. */
export type TClipLocation = "sync" | "device";

/**
 * A file kept as a clip (a screenshot, an image, any file): what's known of it.
 * Its bytes are kept apart, on the device ({@link TFileStore}), and never sync.
 */
export type TClipFile = {
  /** Its name, also the clip's content, so it's found and sorted by it. */
  name: string;
  /** Its media type (`image/png`), or empty when unknown. */
  type: string;
  /** Its size, in bytes. */
  size: number;
  /** An image's size in pixels, when known. */
  width: number | null;
  height: number | null;
  /** A small picture of an image, as a data URL, for the list; `null` for other files. */
  thumb: string | null;
};

/** What the user writes into a clip. */
export type TClipFields = {
  /** Optional title; empty when not set. */
  title: string;
  /** The saved text. Never blank. For a file, its name. */
  content: string;
  /** Lowercase, unique, in the order they were added. */
  tags: ReadonlyArray<string>;
  /** Kept out of sight (a password, a secret) until revealed. Never a file. */
  sensitive: boolean;
  /** The file it holds, when it holds one rather than text. */
  file?: TClipFile | null;
};

export type TClip = TClipFields & {
  /** The file it holds, or `null` for text. */
  file: TClipFile | null;
  id: string;
  createdAt: number;
  updatedAt: number;
  location: TClipLocation;
  /**
   * True when the user chose to keep this clip on the device. Otherwise a
   * device-only clip is just waiting for sync space and moves there on its own.
   */
  keepOnDevice: boolean;
  /** True while the change is waiting to be written to sync. */
  pending: boolean;
  /** Kept at the top of the list, whatever the order. */
  pinned: boolean;
  /** Where the clip sits in the user's own order; `null` until moved (it then sits by when it was saved). */
  order: number | null;
  /** When it was last copied or pasted on this device, if ever. */
  usedAt: number | null;
  /** How many times it was copied or pasted on this device. */
  uses: number;
  /**
   * A sensitive clip's content, sealed with the vault (while a PIN is set); its `content` is then
   * empty until the PIN opens it. `null` when it's held in the clear.
   */
  sealed: string | null;
  /**
   * Stored fields this version doesn't know, kept as they are so an older
   * version on another device never wipes what a newer one wrote.
   */
  extra: Record<string, unknown>;
};

/**
 * Stored shape of a clip. Short field names keep each item small, since
 * sync storage counts every byte of keys and JSON values. Optional fields are
 * only written when set.
 */
export type TClipRecord = {
  /** Content (body) */
  b: string;
  /** Title */
  t?: string;
  /** Tags */
  g?: Array<string>;
  /** Sensitive: 1 */
  s?: 1;
  /** Created at (ms) */
  c: number;
  /** Updated at (ms) */
  u: number;
  /** Kept on the device by the user. Only set on device records, never synced. */
  k?: 1;
  /** On a sensitive clip, the PIN resets made before it was saved. Only written when there were any. */
  r?: number;
  /** Pinned to the top: 1 */
  p?: 1;
  /** Its place in the user's own order, once moved there. */
  o?: number;
  /** A sensitive clip's content, sealed (the body is then empty). */
  e?: string;
  /** The file it holds, when it holds one. Only on device records: files never sync. */
  f?: TFileRecord;
};

/** Stored shape of a clip's file. */
export type TFileRecord = {
  /** Name */
  n: string;
  /** Media type, when known */
  m?: string;
  /** Size (bytes) */
  z: number;
  /** Width and height (pixels), for an image */
  w?: number;
  h?: number;
  /** Thumbnail, as a data URL */
  i?: string;
};

/** How a clip was used on this device: when last, and how many times. Never synced. */
export type TClipUsage = { at: number; count: number };

/** Record fields this version understands; anything else is kept in `extra`. */
const KNOWN_FIELDS = new Set(["b", "t", "g", "s", "c", "u", "k", "r", "p", "o", "e", "f"]);

const CLIP_KEY_PREFIX = "c:";

/** Creates a clip ID. IDs only need to be unique per user, so 10 characters out of 36 are plenty. */
export const createId = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 10);

/** What a valid clip ID looks like, in storage keys and in backups. */
export const ID_PATTERN = /^[0-9a-z]{1,32}$/;

/**
 * Builds the storage key of a clip.
 *
 * @param id The clip ID.
 * @returns The key, `c:<id>`.
 */
export function clipKey(id: string): string {
  return `${CLIP_KEY_PREFIX}${id}`;
}

/**
 * Reads the clip ID out of a storage key.
 *
 * @param key A storage key.
 * @returns The ID, or `null` when the key isn't a clip key.
 */
export function idFromKey(key: string): string | null {
  return key.startsWith(CLIP_KEY_PREFIX) && key.length > CLIP_KEY_PREFIX.length ? key.slice(CLIP_KEY_PREFIX.length) : null;
}

/**
 * Cleans up a title: one line, no surrounding spaces, at most the title limit.
 *
 * @param title The title as typed.
 * @returns The title to store.
 */
export function normalizeTitle(title: string): string {
  return title.replace(/\s+/g, " ").trim().slice(0, CLIP_LIMITS.maxTitleLength);
}

/**
 * Cleans up content. Clipboard text is kept exactly as it is (spaces and
 * line breaks included), only cut at the content limit; text that is
 * nothing but white space counts as empty.
 *
 * @param content The content as typed or pasted.
 * @returns The content to store, or an empty string when there is none.
 */
export function normalizeContent(content: string): string {
  return content.trim().length === 0 ? "" : content.slice(0, CLIP_LIMITS.maxContentLength);
}

/**
 * Hides sensitive content behind dots, one per character, at most 30, so the
 * row and the detail look alike without showing how long it really is past that.
 *
 * @param content The content.
 * @returns The dots.
 */
export function maskContent(content: string): string {
  // A sealed clip's content isn't known until opened: dots of no telling length.
  return "•".repeat(content.length === 0 ? 10 : Math.min(content.length, 30));
}

/**
 * Cleans up one tag: lowercase, without the separators that end a tag as it's typed.
 *
 * @param tag The tag as typed.
 * @returns The tag, or an empty string when nothing is left.
 */
export function normalizeTag(tag: string): string {
  return tag.replace(/[,;]/g, "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, CLIP_LIMITS.maxTagLength);
}

/**
 * Cleans up a set of tags: each one normalized, blanks and repeats dropped, at most the tag limit.
 *
 * @param tags The tags.
 * @returns The tags to store, in their first order.
 */
export function normalizeTags(tags: ReadonlyArray<unknown>): Array<string> {
  const seen = new Set<string>();

  for (const tag of tags) {
    const clean = typeof tag === "string" ? normalizeTag(tag) : "";

    if (clean.length > 0 && seen.size < CLIP_LIMITS.maxTags) {
      seen.add(clean);
    }
  }

  return [...seen];
}

/**
 * Checks that a stored value is a well-formed clip record.
 *
 * @param value A value read from storage.
 * @returns Whether the value is a clip record.
 */
export function isClipRecord(value: unknown): value is TClipRecord {
  return isObject(value)
    && typeof value.b === "string"
    && typeof value.c === "number"
    && typeof value.u === "number"
    && (value.t === undefined || typeof value.t === "string")
    && (value.g === undefined || Array.isArray(value.g))
    && (value.s === undefined || value.s === 1)
    && (value.k === undefined || value.k === 1)
    && (value.r === undefined || Number.isSafeInteger(value.r))
    && (value.p === undefined || value.p === 1)
    && (value.o === undefined || Number.isFinite(value.o))
    && (value.e === undefined || typeof value.e === "string")
    && (value.f === undefined || isFileRecord(value.f));
}

/**
 * Checks that a stored value is a well-formed file record.
 *
 * @param value A value read from storage.
 * @returns Whether it is one.
 */
export function isFileRecord(value: unknown): value is TFileRecord {
  const size = (field: unknown): boolean => field === undefined || (Number.isSafeInteger(field) && (field as number) > 0);

  return isObject(value)
    && typeof value.n === "string"
    && Number.isSafeInteger(value.z)
    && (value.z as number) >= 0
    && (value.m === undefined || typeof value.m === "string")
    && size(value.w)
    && size(value.h)
    && (value.i === undefined || typeof value.i === "string");
}

/**
 * Converts a clip's file to its stored record, leaving out what isn't known.
 *
 * @param file The file.
 * @returns The record.
 */
function encodeFile(file: TClipFile): TFileRecord {
  return {
    n: file.name,
    z: file.size,
    ...(file.type === "" ? {} : { m: file.type }),
    ...(file.width === null || file.height === null ? {} : { w: file.width, h: file.height }),
    ...(file.thumb === null ? {} : { i: file.thumb }),
  };
}

/**
 * Converts a stored file record back to a clip's file.
 *
 * @param record The record.
 * @returns The file.
 */
function decodeFile(record: TFileRecord): TClipFile {
  return { name: record.n, type: record.m ?? "", size: record.z, width: record.w ?? null, height: record.h ?? null, thumb: record.i ?? null };
}

/**
 * Tells whether a record is a sensitive clip saved before the last PIN reset.
 * The reset deleted the ones its device could see; this finds the rest, kept
 * on another device or still on their way to sync, wherever they turn up.
 *
 * @param record A stored record.
 * @param pinResets How many times the PIN was reset.
 * @returns Whether the reset took the clip away.
 */
export function isOrphaned(record: TClipRecord, pinResets: number): boolean {
  return record.s === 1 && (record.r ?? 0) < pinResets;
}

function readExtra(record: TClipRecord): Record<string, unknown> {
  const extra: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(record)) {
    if (!KNOWN_FIELDS.has(key)) {
      extra[key] = value;
    }
  }

  return extra;
}

/**
 * Converts a clip to its stored record. Fields this version doesn't know are written back as they were.
 *
 * @param clip The clip's fields, times and extras.
 * @param pinResets For a sensitive clip, the PIN resets made before it was saved.
 * @returns The record.
 */
export function encodeClip(clip: TClipFields & Pick<TClip, "createdAt" | "updatedAt"> & Partial<Pick<TClip, "keepOnDevice" | "extra" | "pinned" | "order" | "sealed">>, pinResets = 0): TClipRecord {
  // Sealed, the content is never stored in the clear: the body stays empty.
  const sealed = clip.sensitive ? clip.sealed ?? null : null;
  const record: TClipRecord = { ...clip.extra, b: sealed === null ? clip.content : "", c: clip.createdAt, u: clip.updatedAt };

  if (sealed !== null) {
    record.e = sealed;
  }

  if (clip.title.length > 0) {
    record.t = clip.title;
  }

  if (clip.tags.length > 0) {
    record.g = [...clip.tags];
  }

  if (clip.sensitive) {
    record.s = 1;

    if (pinResets > 0) {
      record.r = pinResets;
    }
  }

  if (clip.keepOnDevice === true) {
    record.k = 1;
  }

  if (clip.pinned === true) {
    record.p = 1;
  }

  if (typeof clip.order === "number") {
    record.o = clip.order;
  }

  if (clip.file !== undefined && clip.file !== null) {
    record.f = encodeFile(clip.file);
  }

  return record;
}

/**
 * Converts a stored record back to a clip.
 *
 * @param id The clip ID.
 * @param record The stored record.
 * @param location Where the record is stored.
 * @param pending Whether the record is still waiting to be written to sync.
 * @param usage How it was used on this device, if it was.
 * @returns The clip.
 */
export function decodeClip(id: string, record: TClipRecord, location: TClipLocation, pending = false, usage?: TClipUsage): TClip {
  return {
    id,
    title: typeof record.t === "string" ? record.t : "",
    content: record.b,
    tags: normalizeTags(record.g ?? []),
    sensitive: record.s === 1,
    createdAt: record.c,
    updatedAt: record.u,
    location,
    keepOnDevice: location === "device" && record.k === 1,
    pending,
    pinned: record.p === 1,
    order: record.o ?? null,
    usedAt: usage?.at ?? null,
    uses: usage?.count ?? 0,
    sealed: record.e ?? null,
    file: record.f === undefined ? null : decodeFile(record.f),
    extra: readExtra(record),
  };
}

/**
 * Tells whether a clip holds an image that can go back on the clipboard as one.
 *
 * @param clip The clip.
 * @returns Whether it does.
 */
export function isImageClip(clip: Pick<TClip, "file">): boolean {
  return clip.file?.type.startsWith("image/") === true;
}

type TSortable = Pick<TClip, "id" | "createdAt">;

/**
 * Orders clips newest first, as the list shows them, then by ID, so ties
 * between clips saved on two devices at once stay in the same order everywhere.
 *
 * @param a The first clip.
 * @param b The second clip.
 * @returns A negative number when `a` comes first, positive when `b` does.
 */
export function compareClips(a: TSortable, b: TSortable): number {
  if (a.createdAt !== b.createdAt) {
    return b.createdAt - a.createdAt;
  }

  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Collects the clip records in a storage area dump, skipping anything malformed.
 *
 * @param items Everything stored in one area.
 * @returns The records by clip ID.
 */
export function readRecords(items: Record<string, unknown>): Map<string, TClipRecord> {
  const records = new Map<string, TClipRecord>();

  for (const [key, value] of Object.entries(items)) {
    const id = idFromKey(key);

    if (id !== null && isClipRecord(value)) {
      records.set(id, value);
    }
  }

  return records;
}
