import type { TClip, TClipFields } from "./model";
import type { TTheme } from "./settings";

import { isObject, tryCatchSync } from "@eoussama/core";

import { ClipError } from "./errors";
import { ID_PATTERN, normalizeContent, normalizeTags, normalizeTitle } from "./model";
import { positiveOr } from "./values";



/** Identifies a Clave backup file. */
export const BACKUP_APP = "clave";
export const BACKUP_VERSION = 1;

export type TBackupClip = {
  id: string;
  title: string;
  content: string;
  tags: Array<string>;
  sensitive: boolean;
  createdAt: number;
  updatedAt: number;
  keepOnDevice: boolean;
  pinned: boolean;
  /** Its place in the user's own order, if it was moved. */
  order: number | null;
};

export type TBackup = {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  clips: Array<TBackupClip>;
  /** The settings worth carrying over. The PIN is never exported. */
  settings: { theme: TTheme };
};

/**
 * Builds a full backup: every text clip with all its details, and the
 * appearance. Files and screenshots stay out: they'd make a backup heavy, and
 * they stay on the device that has them.
 *
 * @param clips The clips.
 * @param settings The settings to carry over.
 * @param settings.theme The color scheme.
 * @param now When the backup is made.
 * @returns The backup, ready for `JSON.stringify`.
 */
export function toBackup(clips: ReadonlyArray<TClip>, settings: { theme: TTheme }, now: Date): TBackup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    clips: clips.filter(clip => clip.file === null).map(clip => ({
      id: clip.id,
      title: clip.title,
      content: clip.content,
      tags: [...clip.tags],
      sensitive: clip.sensitive,
      createdAt: clip.createdAt,
      updatedAt: clip.updatedAt,
      keepOnDevice: clip.keepOnDevice,
      pinned: clip.pinned,
      order: clip.order,
    })),
    settings: { theme: settings.theme },
  };
}

/**
 * Names a backup after the day it was made, in local time.
 *
 * @param now When the backup is made.
 * @returns For example `clave-2026-12-02.json`.
 */
export function backupName(now: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");

  return `clave-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

/** Largest backup accepted, in characters, and most clips in one. */
export const MAX_BACKUP_SIZE = 5_000_000;
export const MAX_BACKUP_CLIPS = 5_000;

/** The app a Swift TODO backup comes from. */
export const SWIFT_TODO_APP = "swift-todo";

/** A clip read from a backup, ready to import. */
export type TImportClip = TClipFields & Pick<TClip, "id" | "createdAt" | "updatedAt" | "keepOnDevice" | "pinned" | "order">;

export type TBackupPreview = {
  /** Which app made the backup. */
  source: typeof BACKUP_APP | typeof SWIFT_TODO_APP;
  clips: Array<TImportClip>;
  /** Entries left out because they were malformed or empty. */
  skipped: number;
};

function fail(): never {
  throw new ClipError("invalid-backup");
}

/**
 * Picks the `#words` out of a to-do, which Swift TODO uses as tags.
 *
 * @param text The to-do text.
 * @returns The tags, without the `#`.
 */
export function hashTags(text: string): Array<string> {
  return [...text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)].map(match => match[1]!);
}

/**
 * Reads what every kind of backup entry has: its content, ID, times and
 * whether it's kept on the device. The kind of backup supplies the rest.
 *
 * @param entry The entry.
 * @param text Its content, as the backup holds it.
 * @param now When the import happens, for missing times.
 * @param rest The title, tags and sensitivity, from the entry and its cleaned content.
 * @returns The clip, or `null` when it's unusable.
 */
function readEntry(entry: Record<string, unknown>, text: unknown, now: number, rest: (content: string) => Pick<TImportClip, "title" | "tags" | "sensitive">): TImportClip | null {
  const content = typeof text === "string" ? normalizeContent(text) : "";

  if (content.length === 0) {
    return null;
  }

  const createdAt = positiveOr(entry.createdAt, now);

  return {
    id: typeof entry.id === "string" && ID_PATTERN.test(entry.id) ? entry.id : "",
    content,
    ...rest(content),
    createdAt,
    updatedAt: Math.max(positiveOr(entry.updatedAt, createdAt), createdAt),
    keepOnDevice: entry.keepOnDevice === true,
    pinned: entry.pinned === true,
    order: typeof entry.order === "number" && Number.isFinite(entry.order) ? entry.order : null,
  };
}

/**
 * Reads a Clave backup entry.
 *
 * @param entry A clip from the backup.
 * @param now When the import happens, for missing times.
 * @returns The clip, or `null` when it's unusable.
 */
function readClaveClip(entry: unknown, now: number): TImportClip | null {
  return isObject(entry)
    ? readEntry(entry, entry.content, now, () => ({
        title: typeof entry.title === "string" ? normalizeTitle(entry.title) : "",
        tags: normalizeTags(Array.isArray(entry.tags) ? entry.tags : []),
        sensitive: entry.sensitive === true,
      }))
    : null;
}

/**
 * Reads a Swift TODO backup entry as a clip: the to-do text is the content,
 * its `#words` the tags, and a hidden to-do a sensitive clip.
 *
 * @param entry A to-do from the backup.
 * @param now When the import happens, for missing times.
 * @returns The clip, or `null` when it's unusable.
 */
function readSwiftTodo(entry: unknown, now: number): TImportClip | null {
  return isObject(entry)
    ? readEntry(entry, entry.text, now, content => ({ title: "", tags: normalizeTags(hashTags(content)), sensitive: entry.hidden === true }))
    : null;
}

/**
 * Reads and checks a backup file: a Clave backup, or a Swift TODO one. Anything
 * malformed in an entry drops that entry rather than the import; a file that
 * isn't a backup at all is refused.
 *
 * @param text The file's content.
 * @param now When the import happens, for entries without times.
 * @returns What will be imported, with counts for a preview.
 * @throws {ClipError} `invalid-backup` when the file isn't a usable backup.
 */
export function parseBackup(text: string, now = Date.now()): TBackupPreview {
  if (text.length > MAX_BACKUP_SIZE) {
    fail();
  }

  // Not JSON reads as `null`: refused just below, like any other file that isn't a backup.
  const [, raw] = tryCatchSync<Error, unknown>(() => JSON.parse(text));

  if (!isObject(raw) || typeof raw.version !== "number") {
    fail();
  }

  // A backup from a newer Clave may hold its clips differently: refused rather than misread.
  if (raw.app === BACKUP_APP && raw.version > BACKUP_VERSION) {
    fail();
  }

  const source = raw.app === BACKUP_APP && Array.isArray(raw.clips)
    ? BACKUP_APP
    : raw.app === SWIFT_TODO_APP && Array.isArray(raw.todos) ? SWIFT_TODO_APP : fail();
  const entries = (source === BACKUP_APP ? raw.clips : raw.todos) as Array<unknown>;
  const read = source === BACKUP_APP ? readClaveClip : readSwiftTodo;
  const seen = new Set<string>();
  const clips: Array<TImportClip> = [];

  for (const entry of entries.slice(0, MAX_BACKUP_CLIPS)) {
    const clip = read(entry, now);

    if (clip === null || (clip.id !== "" && seen.has(clip.id))) {
      continue;
    }

    seen.add(clip.id);
    clips.push(clip);
  }

  return { source, clips, skipped: entries.length - clips.length };
}
