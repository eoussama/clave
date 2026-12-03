import type { TImportClip } from "./backup";
import type { TClip, TClipFields } from "./model";
import type { TSettings } from "./settings";



/** `sync` while browser sync storage works; `local` when it is off or unsupported. */
export type TStorageMode = "sync" | "local";

/** Projected use of the sync quotas, counting changes that are still waiting to be written. */
export type TStorageUsage = {
  bytes: number;
  quotaBytes: number;
  items: number;
  maxItems: number;
  /** Highest share of the byte or item quota in use, from 0 to 1. */
  ratio: number;
};

export type TStorageStatus = {
  mode: TStorageMode;
  /** Changes waiting to be written to sync. */
  pending: number;
  /** Clips in sync, counting those waiting to be written. */
  synced: number;
  /** Clips on this device only: kept there by the user, or waiting for sync space. */
  deviceOnly: number;
  /** Device-only clips the user chose to keep there; the rest move to sync once space frees up. */
  keptOnDevice: number;
  usage: TStorageUsage;
  /** When the next attempt to write pending changes is planned, if any. */
  retryAt: number | null;
};

export type TClipSnapshot = {
  /** In display order. */
  clips: Array<TClip>;
  settings: TSettings;
  status: TStorageStatus;
};

/** What `update` can change: the fields, and whether it's pinned or where it sits in the user's order. */
export type TClipPatch = Partial<TClipFields & Pick<TClip, "pinned" | "order">>;

/** Merging adds the clips that aren't here yet; replacing deletes the current ones first. */
export type TImportMode = "merge" | "replace";

export type TImportResult = {
  added: number;
  /** Clips already here, left as they are when merging. */
  skipped: number;
  /** Current clips deleted when replacing. */
  removed: number;
};

/** Which storage area changed, as reported to subscribers. */
export type TChangedArea = "sync" | "local";

export type TClipRepository = {
  load: () => Promise<TClipSnapshot>;
  /** Saves a new clip, under the ID given (a file's, whose bytes were kept under it first), or a new one. */
  add: (fields: TClipFields, id?: string) => Promise<TClip>;
  update: (id: string, patch: TClipPatch) => Promise<void>;
  /** Deletes a clip. @returns the removed clip, or `null` when it was already gone. */
  remove: (id: string) => Promise<TClip | null>;
  /** Deletes several clips. @returns those removed. */
  removeMany: (ids: ReadonlyArray<string>) => Promise<Array<TClip>>;
  /** Puts deleted clips back as they were. */
  restore: (clips: ReadonlyArray<TClip>) => Promise<void>;
  /** Moves clips in the user's own order. */
  reorder: (orders: ReadonlyMap<string, number>) => Promise<void>;
  /** Notes, on this device, that a clip was used. */
  markUsed: (id: string) => Promise<void>;
  /** Seals every sensitive clip held in the clear, once a PIN is set. */
  sealAll: () => Promise<void>;
  /** Opens every sealed clip back into the clear, once the PIN is removed. */
  unsealAll: (open: (sealed: string) => Promise<string | null>) => Promise<void>;
  /**
   * Chooses whether a clip is synced. Turning sync off keeps it on the
   * device for good; turning it on fails with `sync-full` when it doesn't fit.
   */
  setSynced: (id: string, synced: boolean) => Promise<void>;
  /** Changes some settings, keeping any this version doesn't know. */
  saveSettings: (patch: Partial<TSettings>) => Promise<void>;
  /** Removes a forgotten PIN, with the sensitive clips saved before, on every device. */
  resetPin: () => Promise<void>;
  /** Imports clips from a backup, merging with or replacing the current ones. */
  importClips: (clips: ReadonlyArray<TImportClip>, mode: TImportMode) => Promise<TImportResult>;
  /** Writes pending changes to sync now, as far as the limits allow. */
  flush: () => Promise<void>;
  /** Calls `listener` when stored clips change in any extension context or on another device. */
  subscribe: (listener: (area: TChangedArea) => void) => () => void;
};
