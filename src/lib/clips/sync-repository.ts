import type { TImportClip } from "./backup";
import type { TSyncLimits, TSyncQuotaConstants } from "./limits";
import type { TClip, TClipFields, TClipLocation, TClipRecord, TClipUsage } from "./model";
import type { TChangedArea, TClipPatch, TClipRepository, TClipSnapshot, TImportMode, TImportResult, TStorageMode, TStorageUsage } from "./repository";
import type { TSettings } from "./settings";
import type { TBudgetArea } from "./write-budget";

import { isObject, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { sealText } from "../vault";
import { classifyStorageError, ClipError } from "./errors";
import { FLUSH_ALARM, FLUSH_ALARM_DELAY_MINUTES, FLUSH_DEBOUNCE_MS, resolveSyncLimits, SAFETY } from "./limits";
import { withLock } from "./lock";
import { clipKey, compareClips, createId, decodeClip, encodeClip, idFromKey, isClipRecord, isOrphaned, normalizeContent, normalizeTags, normalizeTitle, readRecords } from "./model";
import { mergeSettings, mergeSettingsDoc, parseSettings, SETTINGS_KEY } from "./settings";
import { areaBytes, itemBytes } from "./size";
import { same } from "./values";
import { WriteBudget } from "./write-budget";



/** The part of a storage area the repository uses. */
export type TStorageArea = {
  get: (keys?: null | string | Array<string>) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (keys: string | Array<string>) => Promise<void>;
};

type TStorageChangeListener = (changes: Record<string, unknown>, area: string) => void;

export type TRepositoryOptions = {
  /** `undefined` when the browser has no sync storage. */
  sync: TStorageArea | undefined;
  local: TStorageArea;
  /** Holds the write log shared by every extension context. */
  session: TBudgetArea;
  /** The extension always has the `alarms` permission. */
  alarms: {
    create: (name: string, info: { delayInMinutes: number }) => unknown;
    clear: (name: string) => unknown;
  };
  onChanged?: {
    addListener: (listener: TStorageChangeListener) => void;
    removeListener: (listener: TStorageChangeListener) => void;
  };
  limits?: TSyncLimits;
  now?: () => number;
};

/**
 * A queued change. A delete notes the version it removes (`u`), so an edit
 * made since on another device isn't wiped out with it. The settings document
 * is queued under `@settings` (which can't clash with a clip ID), with the
 * synced value it was changed from (`base`), to merge with edits made elsewhere.
 */
type TOutboxEntry = { op: "put"; record: TClipRecord } | { op: "delete"; u?: number } | { op: "doc"; value: unknown; base?: unknown };
type TOutbox = Record<string, TOutboxEntry>;

type TState = {
  mode: TStorageMode;
  /** Raw dump of the sync area. */
  sync: Record<string, unknown>;
  syncRecords: Map<string, TClipRecord>;
  deviceRecords: Map<string, TClipRecord>;
  outbox: TOutbox;
  /** The settings document as it stands: pending, else synced, else the device copy. */
  settings: unknown;
  /** The device copy of the settings: the last synced document, with changes made while sync was off. */
  deviceSettings: unknown;
  /** How many times the PIN was reset, by those settings. */
  pinResets: number;
  /** Days after which clips (and sensitive ones) that aren't pinned go, by those settings; `null` keeps them. */
  expireDays: number | null;
  expireSensitiveDays: number | null;
  /** How each clip was used on this device. */
  usage: Record<string, TClipUsage>;
};

/** The copy of a clip that counts, out of those in each area and the queue. */
type TStored = {
  record: TClipRecord;
  location: TClipLocation;
  pending: boolean;
};

type TChange = {
  id: string;
  /** The new record, or `null` when the clip is deleted. */
  record: TClipRecord | null;
  location: TClipLocation;
};

/** What a change to storage holds: clips, the settings document, or both. */
type TPlan = Array<TChange> | { changes?: Array<TChange>; settings?: unknown };

type TFlushStrategy = {
  /** Move device-only clips to sync when there is room. */
  promote: boolean;
  /** Keep clips that are not in sync yet on the device (after a quota error). */
  demoteNew: boolean;
  /** Keep every pending clip on the device (after a second quota error). */
  demoteAll: boolean;
};

type TFlushPlan = {
  toSet: Record<string, unknown>;
  toRemove: Array<string>;
  /** Clips that go to the device instead of sync. */
  demoted: Map<string, TClipRecord>;
  /** Device keys to delete once sync has been written. */
  localRemove: Array<string>;
};

const OUTBOX_KEY = "outbox";
const USAGE_KEY = "usage";
const DAY_MS = 24 * 60 * 60 * 1_000;
const SETTINGS_ENTRY = `@${SETTINGS_KEY}`;
const META_KEY = "meta";
const SCHEMA_VERSION = 1;
const LOCK_NAME = "clave:storage";
const RETRY_AFTER_FAILURE_MS = 60_000;
const FIRST_STRATEGY: TFlushStrategy = { promote: true, demoteNew: false, demoteAll: false };

/**
 * The time to stamp on an edit: now, but never earlier than the version it
 * replaces. Another device's clock may run ahead of this one's; without this,
 * an edit made here would look older than the one it changes and lose to it.
 *
 * @param previous The edited version's `updatedAt`.
 * @param now This device's clock.
 * @returns The new `updatedAt`.
 */
export function stampAfter(previous: number, now: number): number {
  return Math.max(now, previous + 1);
}

// What a key takes up in sync now, or nothing when it isn't there.
function syncedBytes(state: TState, key: string): number {
  return key in state.sync ? itemBytes(key, state.sync[key]) : 0;
}

// A queued change overtaken by a newer copy in sync, written by another device since.
function isStale(queued: TClipRecord, synced: TClipRecord | undefined): boolean {
  return synced !== undefined && synced.u > queued.u;
}

// A queued delete that another device's later edit overtook: the edit stays.
function deleteOvertaken(entry: { u?: number }, synced: TClipRecord | undefined): boolean {
  return synced !== undefined && synced.u > (entry.u ?? Number.POSITIVE_INFINITY);
}

function isOutboxEntry(id: string, value: unknown): value is TOutboxEntry {
  if (!isObject(value)) {
    return false;
  }

  if (id === SETTINGS_ENTRY) {
    return value.op === "doc" && "value" in value;
  }

  return (value.op === "delete" && (value.u === undefined || Number.isFinite(value.u))) || (value.op === "put" && isClipRecord(value.record));
}

function readOutbox(value: unknown): TOutbox {
  const outbox: TOutbox = {};

  if (isObject(value)) {
    for (const [id, entry] of Object.entries(value)) {
      if (isOutboxEntry(id, entry)) {
        outbox[id] = entry;
      }
    }
  }

  return outbox;
}

// Newest first, like the list: when sync can't hold every clip, the recent ones get the room.
function newestFirst([idA, a]: [string, TClipRecord], [idB, b]: [string, TClipRecord]): number {
  return compareClips({ id: idA, createdAt: a.c }, { id: idB, createdAt: b.c });
}

/**
 * The settings the stored state needs: the PIN resets and how long clips last.
 *
 * @param settings The settings.
 * @param settings.pinResets How many times the PIN was reset.
 * @param settings.expireDays Days after which clips go.
 * @param settings.expireSensitiveDays Days after which sensitive clips go.
 * @returns Those settings.
 */
function pick({ pinResets, expireDays, expireSensitiveDays }: TSettings): Pick<TState, "pinResets" | "expireDays" | "expireSensitiveDays"> {
  return { pinResets, expireDays, expireSensitiveDays };
}

/**
 * Reads how clips were used on this device, leaving out anything malformed.
 *
 * @param value The stored value.
 * @returns The use of each clip, by ID.
 */
function readUsage(value: unknown): Record<string, TClipUsage> {
  const usage: Record<string, TClipUsage> = {};

  if (isObject(value)) {
    for (const [id, entry] of Object.entries(value)) {
      if (isObject(entry) && Number.isFinite(entry.at) && Number.isSafeInteger(entry.count)) {
        usage[id] = { at: entry.at as number, count: entry.count as number };
      }
    }
  }

  return usage;
}

/**
 * Tells whether a clip has outlived how long clips are kept. Pinned clips are kept for good; a
 * sensitive clip goes after the days set for those, or else for any clip. The last change counts.
 *
 * @param record The stored clip.
 * @param state The days set.
 * @param state.expireDays Days after which clips go.
 * @param state.expireSensitiveDays Days after which sensitive clips go.
 * @param now The time now.
 * @returns Whether it's past its time.
 */
export function isExpired(record: TClipRecord, { expireDays, expireSensitiveDays }: Pick<TState, "expireDays" | "expireSensitiveDays">, now: number): boolean {
  const days = record.s === 1 ? expireSensitiveDays ?? expireDays : expireDays;

  return record.p !== 1 && days !== null && now - Math.max(record.c, record.u) > days * DAY_MS;
}

/**
 * Cleans up a clip's fields before they are stored.
 *
 * @param fields The fields as typed.
 * @returns The fields to store.
 * @throws {ClipError} `empty` when there is no content.
 */
function cleanFields(fields: TClipFields): TClipFields {
  const content = normalizeContent(fields.content);

  if (content.length === 0) {
    throw new ClipError("empty");
  }

  const file = fields.file ?? null;

  return {
    title: normalizeTitle(fields.title),
    content,
    tags: normalizeTags(fields.tags),
    // A file is never sensitive: its bytes can't be sealed.
    sensitive: file === null && fields.sensitive,
    file,
  };
}

/**
 * Stores clips in `browser.storage.sync`, working around its limits:
 *
 * - Every change is first saved to a queue (the outbox) in `storage.local`,
 *   so nothing is lost when the popup closes, then written to sync in batches.
 * - Writes stay under the per-minute and per-hour limits ({@link WriteBudget});
 *   when they can't, the queue waits and an alarm retries from the background.
 * - Clips that don't fit in sync stay on the device and move to sync once
 *   space frees up. When sync is off or unsupported, everything stays local.
 */
export class SyncClipRepository implements TClipRepository {
  private readonly limits: TSyncLimits;
  // What the app allows itself of the quotas, with the safety margins taken off.
  private readonly maxBytes: number;
  private readonly maxItems: number;
  private readonly budget: WriteBudget;
  private readonly now: () => number;
  private syncDisabled: boolean;
  private flushTimer: ReturnType<typeof setTimeout> | undefined;
  private retryAt: number | null = null;

  /**
   * Creates a repository.
   *
   * @param options The storage areas and browser APIs to use.
   */
  constructor(private readonly options: TRepositoryOptions) {
    this.limits = options.limits ?? resolveSyncLimits(undefined);
    this.maxBytes = this.limits.quotaBytes * SAFETY.quotaRatio;
    this.maxItems = this.limits.maxItems - SAFETY.reservedItems;
    this.now = options.now ?? Date.now;
    this.budget = new WriteBudget(options.session, this.limits, this.now);
    this.syncDisabled = options.sync === undefined;
  }

  /**
   * Reads the clips and the storage status.
   *
   * @returns The current snapshot.
   */
  async load(): Promise<TClipSnapshot> {
    return this.snapshot(await this.readState());
  }

  /**
   * Saves a new clip. A file stays on the device, kept there.
   *
   * @param fields The clip's title, content, tags and sensitivity, and its file if it holds one.
   * @param id The ID to save it under: a file's, whose bytes were kept under it first.
   * @returns The new clip.
   * @throws {ClipError} `empty` when there is no content.
   */
  async add(fields: TClipFields, id: string = createId()): Promise<TClip> {
    const clean = cleanFields(fields);
    const isFile = clean.file !== null;
    // Sealed ahead of the lock: sealing takes a moment.
    const sealed = clean.sensitive ? await this.seal(clean.content) : null;
    let added: TClip | undefined;

    await this.mutate((state) => {
      const now = this.now();
      // Saved again, a clip already here comes back to the top rather than being there twice. (Not a
      // sensitive one: its content isn't compared. Nor a file: two screenshots share a name.)
      const twin = clean.sensitive || isFile ? undefined : this.view(state).find(clip => !clip.sensitive && clip.file === null && clip.content === clean.content);

      if (twin !== undefined) {
        const tags = normalizeTags([...twin.tags, ...clean.tags]);
        const record = encodeClip({ ...twin, title: twin.title.length > 0 ? twin.title : clean.title, tags, createdAt: now, updatedAt: stampAfter(twin.updatedAt, now), order: null });

        added = decodeClip(twin.id, record, twin.location, twin.location === "sync", state.usage[twin.id]);

        return [{ id: twin.id, record, location: this.locationOf(state, twin) }];
      }

      const record = encodeClip({ ...clean, sealed, keepOnDevice: isFile, createdAt: now, updatedAt: now }, state.pinResets);
      const location = isFile ? "device" : this.placeNew(state, id, record);

      added = decodeClip(id, record, location, location === "sync");

      return [{ id, record, location }];
    });

    return added!;
  }

  /**
   * Changes a clip's title, content, tags or sensitivity.
   *
   * @param id The clip ID.
   * @param patch The fields to change.
   * @returns Once the change is saved.
   * @throws {ClipError} `not-found` when the clip is gone, `empty` when the content would be blank,
   * `sealed` when a sealed clip is made plain without its content.
   */
  async update(id: string, patch: TClipPatch): Promise<void> {
    const sealed = await this.sealPatch(id, patch);

    await this.mutate((state) => {
      const clip = this.find(state, id);
      const sensitive = patch.sensitive ?? clip.sensitive;
      // A sealed clip keeps its seal while it stays sensitive and its content isn't changed; made plain,
      // it needs its content back, in the clear, which only the PIN gives.
      const keepsSeal = clip.sealed !== null && sensitive && patch.content === undefined;

      if (clip.sealed !== null && !sensitive && patch.content === undefined) {
        throw new ClipError("sealed");
      }

      const fields = keepsSeal
        ? { title: normalizeTitle(patch.title ?? clip.title), content: "", tags: normalizeTags(patch.tags ?? clip.tags), sensitive }
        : cleanFields({ ...clip, ...patch });
      const next = { ...clip, ...patch, ...fields, sealed: keepsSeal ? clip.sealed : (fields.sensitive ? sealed : null) };

      // Nothing to write when the stored record would be the same.
      if (same(encodeClip(next), encodeClip(clip))) {
        return [];
      }

      // Pinned or moved, a clip isn't edited: it keeps its time (which a "last edited" would show).
      const edited = !same(encodeClip({ ...next, pinned: clip.pinned, order: clip.order }), encodeClip(clip));
      const updatedAt = edited ? stampAfter(clip.updatedAt, this.now()) : clip.updatedAt;

      return [{ id, record: encodeClip({ ...next, updatedAt }, this.resetsOf(state, id)), location: this.locationOf(state, clip) }];
    });
  }

  /**
   * Moves clips in the user's own order, all at once, without counting it as an edit.
   *
   * @param orders The new place of each clip, by ID.
   * @returns Once saved.
   */
  async reorder(orders: ReadonlyMap<string, number>): Promise<void> {
    await this.mutate(state => this.view(state)
      .filter(clip => orders.has(clip.id) && clip.order !== orders.get(clip.id))
      .map(clip => ({ id: clip.id, record: encodeClip({ ...clip, order: orders.get(clip.id)! }, this.resetsOf(state, clip.id)), location: this.locationOf(state, clip) })));
  }

  /**
   * Notes that a clip was copied or pasted, on this device only: what the
   * "recently used" and "most used" orders go by. Nothing is synced.
   *
   * @param id The clip ID.
   * @returns Once noted.
   */
  async markUsed(id: string): Promise<void> {
    await withLock(LOCK_NAME, async () => {
      const usage = readUsage((await this.options.local.get(USAGE_KEY))[USAGE_KEY]);
      const previous = usage[id];

      await this.options.local.set({ [USAGE_KEY]: { ...usage, [id]: { at: this.now(), count: (previous?.count ?? 0) + 1 } } });
    });
  }

  /**
   * Deletes several clips at once.
   *
   * @param ids The clip IDs.
   * @returns The clips removed, to put them back with {@link restore}.
   */
  async removeMany(ids: ReadonlyArray<string>): Promise<Array<TClip>> {
    let removed: Array<TClip> = [];

    await this.mutate((state) => {
      const wanted = new Set(ids);

      removed = this.view(state).filter(clip => wanted.has(clip.id));

      return removed.map(clip => ({ id: clip.id, record: null, location: this.locationOf(state, clip) }));
    });

    return removed;
  }

  /**
   * Puts deleted clips back as they were (an undo): same IDs, times and place.
   *
   * @param clips The clips, as they were before being deleted.
   * @returns Once saved.
   */
  async restore(clips: ReadonlyArray<TClip>): Promise<void> {
    await this.mutate((state) => {
      const here = new Set(this.view(state).map(clip => clip.id));

      return clips.filter(clip => !here.has(clip.id)).map((clip) => {
        const record = encodeClip(clip, state.pinResets);
        const location = clip.keepOnDevice ? "device" : this.placeNew(state, clip.id, record);

        return { id: clip.id, record, location };
      });
    });
  }

  /**
   * Deletes a clip, from this device and from sync.
   *
   * @param id The clip ID.
   * @returns The removed clip, or `null` when it didn't exist.
   */
  async remove(id: string): Promise<TClip | null> {
    let removed: TClip | null = null;

    await this.mutate((state) => {
      const clip = this.view(state).find(item => item.id === id);

      if (clip === undefined) {
        return [];
      }

      removed = clip;

      return [{ id, record: null, location: this.locationOf(state, clip) }];
    });

    return removed;
  }

  /**
   * Chooses whether a clip is synced. Turning sync off keeps it on the device
   * and frees its sync space; automatic moves leave it there. Turning sync on
   * moves it to sync when it fits.
   *
   * @param id The clip ID.
   * @param synced Whether the clip should be synced.
   * @returns Once the choice is saved.
   * @throws {ClipError} `file` when a file is asked to sync, `sync-unavailable` when sync is off, `sync-full` when the clip doesn't fit.
   */
  async setSynced(id: string, synced: boolean): Promise<void> {
    await this.mutate((state) => {
      const clip = this.find(state, id);

      if (synced && clip.file !== null) {
        throw new ClipError("file");
      }

      if (synced && state.mode === "local") {
        throw new ClipError("sync-unavailable");
      }

      if (synced ? clip.location === "sync" : clip.keepOnDevice) {
        return [];
      }

      const record = encodeClip({ ...clip, keepOnDevice: !synced, updatedAt: stampAfter(clip.updatedAt, this.now()) }, this.resetsOf(state, id));

      if (!synced) {
        return [{ id, record, location: "device" }];
      }

      if (this.placeNew(state, id, record) !== "sync") {
        throw new ClipError("sync-full");
      }

      return [{ id, record, location: "sync" }];
    });
  }

  /**
   * Imports clips from a backup. Merging adds those that aren't here yet (by
   * ID); replacing deletes the current clips first. Imported clips queue for
   * sync like new ones, and those that don't fit stay on the device.
   *
   * @param clips The clips, read from a backup.
   * @param mode Merge with or replace the current clips.
   * @returns What was added, skipped and removed.
   */
  async importClips(clips: ReadonlyArray<TImportClip>, mode: TImportMode): Promise<TImportResult> {
    const result: TImportResult = { added: 0, skipped: 0, removed: 0 };
    // Sensitive clips are sealed as they come in, ahead of the lock.
    const seals = await Promise.all(clips.map(async clip => (clip.sensitive ? this.seal(normalizeContent(clip.content)) : null)));

    await this.mutate((state) => {
      const current = this.view(state);
      const existing = new Set(current.map(clip => clip.id));
      const used = new Set<string>();
      const changes: Array<TChange> = [];

      if (mode === "replace") {
        changes.push(...current.map(clip => ({ id: clip.id, record: null, location: this.locationOf(state, clip) })));
        result.removed = current.length;
      }

      for (const [index, clip] of clips.entries()) {
        if (mode === "merge" && existing.has(clip.id)) {
          result.skipped += 1;
          continue;
        }

        // A clip without an ID, or one taken (replacing, by a clip being deleted), gets a new one.
        const id = clip.id === "" || existing.has(clip.id) || used.has(clip.id) ? createId() : clip.id;
        const record = encodeClip({ ...clip, ...cleanFields(clip), sealed: seals[index] }, state.pinResets);
        const fits = this.fitsItem(clipKey(id), record);

        used.add(id);
        changes.push({ id, record, location: state.mode === "local" || clip.keepOnDevice || !fits ? "device" : "sync" });
        result.added += 1;
      }

      return changes;
    });

    return result;
  }

  /**
   * Seals every sensitive clip held in the clear, with the vault: once a PIN is set.
   * Not an edit: the clips keep their times.
   *
   * @returns Once sealed.
   */
  async sealAll(): Promise<void> {
    const state = await this.readState();
    const plain = this.view(state).filter(clip => clip.sensitive && clip.sealed === null);
    const seals = new Map(await Promise.all(plain.map(async clip => [clip.id, await this.seal(clip.content)] as const)));

    await this.mutate(current => this.view(current)
      .filter(clip => clip.sealed === null && typeof seals.get(clip.id) === "string")
      .map(clip => ({ id: clip.id, record: encodeClip({ ...clip, sealed: seals.get(clip.id)! }, this.resetsOf(current, clip.id)), location: this.locationOf(current, clip) })));
  }

  /**
   * Opens every sealed clip back into the clear: once the PIN is removed. A clip that
   * can't be opened (sealed for another vault) is deleted, as it could never be read again.
   *
   * @param open Opens a sealed content, with the vault's private key.
   * @returns Once opened.
   */
  async unsealAll(open: (sealed: string) => Promise<string | null>): Promise<void> {
    const state = await this.readState();
    const sealed = this.view(state).filter(clip => clip.sealed !== null);
    const opened = new Map(await Promise.all(sealed.map(async clip => [clip.id, await open(clip.sealed!)] as const)));

    await this.mutate(current => this.view(current)
      .filter(clip => clip.sealed !== null && opened.has(clip.id))
      .map((clip) => {
        const text = opened.get(clip.id) ?? null;

        return { id: clip.id, record: text === null ? null : encodeClip({ ...clip, content: text, sealed: null }, this.resetsOf(current, clip.id)), location: this.locationOf(current, clip) };
      }));
  }

  /**
   * Changes some settings, keeping any this version doesn't know. They sync
   * like clips, and are merged key by key with changes made on another device.
   *
   * @param patch The settings to change.
   * @returns Once saved.
   */
  async saveSettings(patch: Partial<TSettings>): Promise<void> {
    await this.mutate(state => ({ settings: mergeSettings(state.settings, patch) }));
  }

  /**
   * Removes a forgotten PIN, with the sensitive clips it guarded, on every
   * device. Clips saved before the reset count as taken away ({@link isOrphaned}):
   * no device shows them once it knows of the reset, and each deletes them
   * at its next flush, wherever they were kept.
   *
   * @returns Once saved.
   */
  async resetPin(): Promise<void> {
    await this.mutate(state => ({ settings: mergeSettings(state.settings, { pin: null, vault: null, pinResets: state.pinResets + 1 }) }));
  }

  /**
   * Writes pending changes to sync now, as far as the limits allow, and
   * moves device-only clips to sync when there is room.
   *
   * @returns Once done, or once the next attempt is scheduled.
   */
  async flush(): Promise<void> {
    clearTimeout(this.flushTimer);
    this.flushTimer = undefined;

    await withLock(LOCK_NAME, async () => this.flushLocked(FIRST_STRATEGY));
  }

  /**
   * Follows changes to stored clips, from any extension context or another device.
   *
   * @param listener Called with the area that changed.
   * @returns A function that stops following.
   */
  subscribe(listener: (area: TChangedArea) => void): () => void {
    const onChanged = this.options.onChanged;

    if (onChanged === undefined) {
      return () => {};
    }

    const handler: TStorageChangeListener = (changes, area) => {
      if (area !== "sync" && area !== "local") {
        return;
      }

      if (Object.keys(changes).some(key => key === OUTBOX_KEY || key === SETTINGS_KEY || idFromKey(key) !== null)) {
        listener(area);
      }
    };

    onChanged.addListener(handler);

    return () => onChanged.removeListener(handler);
  }

  // State

  private async readState(): Promise<TState> {
    let mode: TStorageMode = this.syncDisabled ? "local" : "sync";
    let sync: Record<string, unknown> = {};
    // Both areas at once: they don't depend on each other.
    const [read, local] = await Promise.all([
      mode === "sync" ? tryCatch(async () => this.options.sync!.get(null)) : null,
      this.options.local.get(null),
    ]);

    if (read !== null) {
      const [error, items] = read;

      if (error === null) {
        sync = items;
      }
      else if (classifyStorageError(error) === "unavailable") {
        this.syncDisabled = true;
        mode = "local";
      }
      else {
        throw error;
      }
    }

    const outbox = readOutbox(local[OUTBOX_KEY]);
    const pending = outbox[SETTINGS_ENTRY];
    // A pending change shows merged with whatever another device has synced since.
    const settings = pending?.op === "doc" ? mergeSettingsDoc(pending.value, pending.base, sync[SETTINGS_KEY]) : (SETTINGS_KEY in sync ? sync[SETTINGS_KEY] : local[SETTINGS_KEY]);

    return {
      mode,
      sync,
      syncRecords: readRecords(sync),
      deviceRecords: readRecords(local),
      outbox,
      settings,
      deviceSettings: local[SETTINGS_KEY],
      ...pick(parseSettings(settings)),
      usage: readUsage(local[USAGE_KEY]),
    };
  }

  // Every clip stored: device and sync records, with pending changes applied.
  private stored(state: TState): Map<string, TStored> {
    const stored = new Map<string, TStored>();

    for (const [id, record] of state.deviceRecords) {
      stored.set(id, { record, location: "device", pending: false });
    }

    // A clip in both areas is mid-move between them; the newer copy wins.
    // A pending delete removes the sync copy only; a device copy stays.
    for (const [id, record] of state.syncRecords) {
      const device = stored.get(id);
      const pending = state.outbox[id];

      if (pending?.op === "delete" && !deleteOvertaken(pending, record)) {
        continue;
      }

      if (device === undefined || device.record.u <= record.u) {
        stored.set(id, { record, location: "sync", pending: false });
      }
    }

    for (const [id, entry] of Object.entries(state.outbox)) {
      if (entry.op === "put" && !isStale(entry.record, state.syncRecords.get(id))) {
        stored.set(id, { record: entry.record, location: "sync", pending: true });
      }
    }

    return stored;
  }

  // The clips as the user sees them: every one stored, but those a PIN reset took away.
  private view(state: TState): Array<TClip> {
    const clips: Array<TClip> = [];

    for (const [id, { record, location, pending }] of this.stored(state)) {
      if (!this.isTaken(state, record)) {
        clips.push(decodeClip(id, record, location, pending, state.usage[id]));
      }
    }

    return clips.sort(compareClips);
  }

  /**
   * Seals content with the vault, when there is one.
   *
   * @param content The content.
   * @returns The sealed content, or `null` without a vault (it's then kept in the clear).
   */
  private async seal(content: string): Promise<string | null> {
    const { vault } = parseSettings((await this.readState()).settings);

    return vault === null ? null : sealText(content, vault.publicKey);
  }

  /**
   * The seal of an edit's content, made ahead: when the clip ends up sensitive with new content, or with
   * content held in the clear until now (it was just made sensitive), and there is a vault.
   *
   * @param id The clip ID.
   * @param patch The edit.
   * @returns The seal, or `null` when none is needed (or there's no vault).
   */
  private async sealPatch(id: string, patch: TClipPatch): Promise<string | null> {
    const clip = this.view(await this.readState()).find(item => item.id === id);

    if (clip === undefined || !(patch.sensitive ?? clip.sensitive)) {
      return null;
    }

    if (patch.content !== undefined) {
      return this.seal(normalizeContent(patch.content));
    }

    return clip.sealed === null ? this.seal(clip.content) : null;
  }

  // Taken away: a sensitive clip a PIN reset took, or a clip past how long clips are kept.
  private isTaken(state: TState, record: TClipRecord): boolean {
    return isOrphaned(record, state.pinResets) || isExpired(record, state, this.now());
  }

  // Deletes the clips taken away, wherever they are.
  private orphans(state: TState): Array<TChange> {
    return [...this.stored(state)]
      .filter(([, { record }]) => this.isTaken(state, record))
      .map(([id, { location }]) => ({ id, record: null, location }));
  }

  // The resets to stamp on a clip saved again: those it has, or those made since, when it has just turned sensitive.
  // Never fewer than it has: a device that hasn't heard of the last reset yet mustn't make the clip look older.
  private resetsOf(state: TState, id: string): number {
    return Math.max(this.stored(state).get(id)?.record.r ?? 0, state.pinResets);
  }

  private snapshot(state: TState): TClipSnapshot {
    const clips = this.view(state);

    return {
      clips,
      settings: parseSettings(state.settings),
      status: {
        mode: state.mode,
        pending: Object.keys(state.outbox).length,
        synced: clips.filter(clip => clip.location === "sync").length,
        deviceOnly: clips.filter(clip => clip.location === "device").length,
        keptOnDevice: clips.filter(clip => clip.keepOnDevice).length,
        usage: this.usage(state),
        retryAt: this.retryAt,
      },
    };
  }

  // Sync usage once every pending change is written.
  private usage(state: TState): TStorageUsage {
    let bytes = areaBytes(state.sync);
    let items = Object.keys(state.sync).length;

    for (const [id, entry] of Object.entries(state.outbox)) {
      const key = entry.op === "doc" ? SETTINGS_KEY : clipKey(id);
      const existing = syncedBytes(state, key);

      if (entry.op === "delete") {
        bytes -= existing;
        // Another device may have removed it from sync since the delete was queued.
        items -= existing > 0 ? 1 : 0;
      }
      else {
        bytes += itemBytes(key, entry.op === "doc" ? entry.value : entry.record) - existing;
        items += existing > 0 ? 0 : 1;
      }
    }

    const { quotaBytes, maxItems } = this.limits;

    return {
      bytes,
      quotaBytes,
      items,
      maxItems,
      ratio: Math.min(1, Math.max(bytes / quotaBytes, items / maxItems)),
    };
  }

  private find(state: TState, id: string): TClip {
    const clip = this.view(state).find(item => item.id === id);

    if (clip === undefined) {
      throw new ClipError("not-found");
    }

    return clip;
  }

  private locationOf(state: TState, clip: TClip): TClipLocation {
    return state.mode === "local" ? "device" : clip.location;
  }

  // Sync when the new clips fit within the safety margin, otherwise the device.
  private placeNew(state: TState, id: string, record: TClipRecord): TClipLocation {
    if (state.mode === "local") {
      return "device";
    }

    const usage = this.usage(state);
    const key = clipKey(id);
    const fits = this.fitsItem(key, record)
      && usage.bytes + itemBytes(key, record) <= this.maxBytes
      && usage.items + 1 <= this.maxItems;

    return fits ? "sync" : "device";
  }

  // Whether one item is small enough for sync at all.
  private fitsItem(key: string, value: unknown): boolean {
    return itemBytes(key, value) <= this.limits.quotaBytesPerItem;
  }

  // Writes

  // Applies changes inside the storage lock, then schedules a flush.
  private async mutate(plan: (state: TState) => TPlan): Promise<void> {
    let changed = false;

    await withLock(LOCK_NAME, async () => {
      const state = await this.readState();

      changed = await this.apply(state, plan(state));
    });

    if (changed) {
      this.scheduleFlush();
    }
  }

  // Saves changes on the device and queues them for sync. Runs inside the storage lock.
  // Returns whether there was anything to save.
  private async apply(state: TState, planned: TPlan): Promise<boolean> {
    const { changes = [], settings } = Array.isArray(planned) ? { changes: planned } : planned;

    if (changes.length === 0 && settings === undefined) {
      return false;
    }

    const outbox = { ...state.outbox };
    const localSet: Record<string, unknown> = {};
    const localRemove: Array<string> = [];

    if (settings !== undefined) {
      // With sync off, a device copy too; the queue carries it to sync once sync is back.
      if (state.mode === "local") {
        localSet[SETTINGS_KEY] = settings;
      }

      // The synced value this change is relative to, to merge against at flush time, so only the keys
      // changed here replace what another device synced. A change on top of a pending one was made to
      // a view that already merged in what sync holds now; with sync off, that is the device copy of
      // the last synced document (kept by every flush), or what the pending change was relative to.
      const previous = state.outbox[SETTINGS_ENTRY];
      const base = state.mode === "local"
        ? (previous?.op === "doc" ? previous.base : state.deviceSettings ?? null)
        : state.sync[SETTINGS_KEY] ?? null;

      outbox[SETTINGS_ENTRY] = { op: "doc", value: settings, base };
    }

    for (const { id, record, location } of changes) {
      const key = clipKey(id);
      const inSync = state.syncRecords.has(id);

      if (record === null && state.deviceRecords.has(id)) {
        localRemove.push(key);
      }

      if (record !== null && location === "sync") {
        outbox[id] = { op: "put", record };

        // Moving from the device to sync: the queued put now holds the clip.
        if (state.deviceRecords.has(id)) {
          localRemove.push(key);
        }

        continue;
      }

      if (record !== null) {
        localSet[key] = record;
      }

      // The sync copy, if any, has to go; otherwise there is nothing left to send.
      if (inSync) {
        const pending = state.outbox[id];

        // The version on screen: the queued edit or the sync copy, whichever is newer.
        outbox[id] = { op: "delete", u: Math.max(pending?.op === "put" ? pending.record.u : 0, state.syncRecords.get(id)!.u) };
      }
      else {
        delete outbox[id];
      }
    }

    await this.options.local.set({ ...localSet, [OUTBOX_KEY]: outbox });

    if (localRemove.length > 0) {
      await this.options.local.remove(localRemove);
    }

    return true;
  }

  private scheduleFlush(): void {
    clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.flushInBackground(), FLUSH_DEBOUNCE_MS);

    // Covers the popup closing before the timer fires.
    void tryCatch(async () => this.options.alarms.create(FLUSH_ALARM, { delayInMinutes: FLUSH_ALARM_DELAY_MINUTES }));
  }

  private scheduleRetry(delayMs: number): void {
    this.retryAt = this.now() + delayMs;

    clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.flushInBackground(), delayMs);

    void tryCatch(async () => this.options.alarms.create(FLUSH_ALARM, {
      delayInMinutes: Math.max(FLUSH_ALARM_DELAY_MINUTES, delayMs / 60_000),
    }));
  }

  /** Writes pending changes without waiting, logging a failure rather than throwing it. */
  flushInBackground(): void {
    this.flush().catch((error: unknown) => console.error("[clave] Could not write pending changes.", error));
  }

  private async flushLocked(strategy: TFlushStrategy): Promise<void> {
    let state = await this.readState();

    // Sensitive clips a PIN reset took away go first, before anything moves to sync: those kept here
    // or waiting for room, still queued, or synced by a device that hadn't heard of the reset yet.
    if (await this.apply(state, this.orphans(state))) {
      state = await this.readState();
    }

    if (state.mode === "local") {
      await this.settleLocally(state);

      return;
    }

    const plan = this.planFlush(state, strategy);
    const hasSet = Object.keys(plan.toSet).length > 0;
    const hasRemove = plan.toRemove.length > 0;
    const ops = (hasSet ? 1 : 0) + (hasRemove ? 1 : 0);

    const wait = await this.budget.reserve(ops);

    if (wait > 0) {
      this.scheduleRetry(wait);

      return;
    }

    // Save demoted clips on the device before removing them from sync.
    if (plan.demoted.size > 0) {
      await this.options.local.set(Object.fromEntries([...plan.demoted].map(([id, record]) => [clipKey(id), record])));
    }

    // Removals first: the plan counts the room they free, so writing first could
    // fail on the quota for nothing. (Demoted clips are already saved above.)
    if (hasRemove) {
      const [error] = await tryCatch(async () => this.options.sync!.remove(plan.toRemove));

      if (error !== null) {
        await this.recover(error, strategy);

        return;
      }
    }

    if (hasSet) {
      const [error] = await tryCatch(async () => this.options.sync!.set(plan.toSet));

      if (error !== null) {
        await this.recover(error, strategy);

        return;
      }
    }

    // The plan takes care of every queued entry, so the outbox is now empty. (Already empty, it isn't
    // written again: every write would wake listeners, like the background, for nothing.)
    if (Object.keys(state.outbox).length > 0) {
      await this.options.local.set({ [OUTBOX_KEY]: {} });
    }

    if (plan.localRemove.length > 0) {
      await this.options.local.remove(plan.localRemove);
    }

    // A device copy of the synced settings, so the PIN still holds if sync stops working later.
    const synced = SETTINGS_KEY in plan.toSet ? plan.toSet[SETTINGS_KEY] : state.sync[SETTINGS_KEY];

    if (synced !== undefined && !same(synced, state.deviceSettings)) {
      await this.options.local.set({ [SETTINGS_KEY]: synced });
    }

    this.retryAt = null;
    void tryCatch(async () => this.options.alarms.clear(FLUSH_ALARM));
  }

  // Decides what to write to sync, what to keep on the device, and what to clean up.
  private planFlush(state: TState, strategy: TFlushStrategy): TFlushPlan {
    const plan: TFlushPlan = { toSet: {}, toRemove: [], demoted: new Map(), localRemove: [] };
    const promoteBytes = this.limits.quotaBytes * SAFETY.promoteRatio;
    let bytes = areaBytes(state.sync);
    let items = Object.keys(state.sync).length;

    const meta = state.sync[META_KEY];

    // Written once; never over another version's number.
    if (!isObject(meta) || typeof meta.v !== "number") {
      const value = { v: SCHEMA_VERSION };

      plan.toSet[META_KEY] = value;
      bytes += itemBytes(META_KEY, value) - (meta === undefined ? 0 : itemBytes(META_KEY, meta));
      items += meta === undefined ? 1 : 0;
    }

    const entries = Object.entries(state.outbox);

    // The settings are tiny and always go to sync, ahead of clips.
    for (const [, entry] of entries) {
      if (entry.op === "doc") {
        const previous = syncedBytes(state, SETTINGS_KEY);
        const value = mergeSettingsDoc(entry.value, entry.base, state.sync[SETTINGS_KEY]);

        plan.toSet[SETTINGS_KEY] = value;
        bytes += itemBytes(SETTINGS_KEY, value) - previous;
        items += previous > 0 ? 0 : 1;
      }
    }

    // Deletions first, so they free space for the rest.
    for (const [id, entry] of entries) {
      if (entry.op === "delete") {
        const key = clipKey(id);

        if (key in state.sync && !deleteOvertaken(entry, state.syncRecords.get(id))) {
          plan.toRemove.push(key);
          bytes -= syncedBytes(state, key);
          items -= 1;
        }
      }
    }

    // A queued change older than the sync copy was overtaken on another device; the newer one stays.
    const puts = entries
      .flatMap(([id, entry]) => entry.op === "put" && !isStale(entry.record, state.syncRecords.get(id)) ? [[id, entry.record] as [string, TClipRecord]] : [])
      .sort(newestFirst);

    for (const [id, record] of puts) {
      const key = clipKey(id);
      const inSync = key in state.sync;
      const previous = syncedBytes(state, key);
      const size = itemBytes(key, record);
      const fits = size <= this.limits.quotaBytesPerItem
        && bytes - previous + size <= this.maxBytes
        && (inSync || items + 1 <= this.maxItems);

      if (strategy.demoteAll || (strategy.demoteNew && !inSync) || !fits) {
        plan.demoted.set(id, record);

        if (inSync) {
          plan.toRemove.push(key);
          bytes -= previous;
          items -= 1;
        }
      }
      else {
        plan.toSet[key] = record;
        bytes += size - previous;
        items += inSync ? 0 : 1;
      }
    }

    for (const [id, record] of [...state.deviceRecords].sort(newestFirst)) {
      const key = clipKey(id);
      const synced = state.syncRecords.get(id);

      if (id in state.outbox || plan.demoted.has(id)) {
        continue;
      }

      // Left over from an interrupted move between areas: keep the newer copy.
      if (synced !== undefined) {
        if (record.u > synced.u) {
          plan.toRemove.push(key);
        }
        else {
          plan.localRemove.push(key);
        }

        continue;
      }

      // The user chose to keep this one on the device.
      if (record.k === 1) {
        continue;
      }

      // The cheap checks first: once sync is past the move-back share, no clip is measured.
      if (!strategy.promote || bytes >= promoteBytes || items + 1 > this.maxItems) {
        continue;
      }

      const size = itemBytes(key, record);

      if (size <= this.limits.quotaBytesPerItem && bytes + size <= promoteBytes) {
        plan.toSet[key] = record;
        plan.localRemove.push(key);
        bytes += size;
        items += 1;
      }
    }

    return plan;
  }

  // Handles a failed sync write: wait, fall back to the device, or stop using sync.
  private async recover(error: unknown, strategy: TFlushStrategy): Promise<void> {
    const failure = classifyStorageError(error);

    if (failure === "unavailable") {
      this.syncDisabled = true;
      await this.settleLocally(await this.readState());

      return;
    }

    if (failure === "quota" && !strategy.demoteAll) {
      // Sync filled up behind our back (another device): retry, keeping new clips local,
      // then everything local if that still doesn't fit.
      await this.flushLocked({ promote: false, demoteNew: true, demoteAll: strategy.demoteNew });

      return;
    }

    console.warn("[clave] Sync write failed, retrying later.", error);
    this.scheduleRetry(RETRY_AFTER_FAILURE_MS);
  }

  // Without sync, pending clips move to the device. Deletions wait for sync to come back.
  private async settleLocally(state: TState): Promise<void> {
    const outbox: TOutbox = {};
    const localSet: Record<string, unknown> = {};

    for (const [id, entry] of Object.entries(state.outbox)) {
      if (entry.op === "put") {
        localSet[clipKey(id)] = entry.record;
      }
      else {
        // Deletions and settings wait in the queue for sync to come back; settings get a device copy.
        if (entry.op === "doc") {
          localSet[SETTINGS_KEY] = entry.value;
        }

        outbox[id] = entry;
      }
    }

    await this.options.local.set({ ...localSet, [OUTBOX_KEY]: outbox });
  }
}

/**
 * Creates the repository wired to the real browser APIs.
 *
 * @returns The repository.
 */
export function createClipRepository(): SyncClipRepository {
  const sync = browser.storage.sync as unknown as (TStorageArea & TSyncQuotaConstants) | undefined;

  return new SyncClipRepository({
    sync,
    local: browser.storage.local as unknown as TStorageArea,
    session: browser.storage.session as unknown as TBudgetArea,
    alarms: browser.alarms,
    onChanged: browser.storage.onChanged as unknown as TRepositoryOptions["onChanged"],
    limits: resolveSyncLimits(sync),
  });
}
