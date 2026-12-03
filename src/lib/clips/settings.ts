import type { TLocale } from "../locale";
import type { TVault } from "../vault";

import { isObject } from "@eoussama/core";

import { isLocale } from "../locale";
import { isVault } from "../vault";

import { isOneOf, same } from "./values";



/** A PIN as stored: never the PIN itself, only a slow salted hash of it. */
export type TPinHash = {
  /** Random salt, base64. */
  salt: string;
  /** PBKDF2-SHA-256 of the PIN and salt, base64. */
  hash: string;
  iterations: number;
};

/** The color scheme: the system's, or one picked. */
export type TTheme = "system" | "light" | "dark";

export const THEMES: ReadonlyArray<TTheme> = ["system", "light", "dark"];

/** How the list is ordered (pinned clips always first). */
export type TSort = "newest" | "oldest" | "used" | "frequent" | "title" | "custom";

export const SORTS: ReadonlyArray<TSort> = ["newest", "oldest", "used", "frequent", "title", "custom"];

/** How long clips last before they're deleted, in days; pinned clips never are. */
export const EXPIRY_DAYS: ReadonlyArray<number> = [1, 7, 30, 90, 365];

/** Settings synced across devices. */
export type TSettings = {
  /** The PIN that guards sensitive clips; `null` when none is set. */
  pin: TPinHash | null;
  /** What seals sensitive clips while a PIN is set; `null` without one (or set before sealing came). */
  vault: TVault | null;
  theme: TTheme;
  /**
   * How many times a forgotten PIN was reset. Sensitive clips are stamped with
   * it as they're saved, so those saved before a reset are known on every
   * device, wherever they were kept, and deleted there.
   */
  pinResets: number;
  sort: TSort;
  /** Days after which clips that aren't pinned are deleted; `null` keeps them. */
  expireDays: number | null;
  /** Days after which sensitive clips that aren't pinned are deleted; `null` keeps them (as long as other clips). */
  expireSensitiveDays: number | null;
  /** The language Clave shows in; `null` follows the browser's. */
  language: TLocale | null;
};

export const DEFAULT_SETTINGS: Readonly<TSettings> = Object.freeze({ pin: null, vault: null, theme: "system", pinResets: 0, sort: "newest", expireDays: null, expireSensitiveDays: null, language: null });

/**
 * Reads a number of days to keep clips for: one of the choices offered, else none.
 *
 * @param value A stored value.
 * @returns The days, or `null`.
 */
function readDays(value: unknown): number | null {
  return typeof value === "number" && EXPIRY_DAYS.includes(value) ? value : null;
}

/** The storage key of the settings document. */
export const SETTINGS_KEY = "settings";

/**
 * Checks that a stored value is a PIN hash.
 *
 * @param value A stored value.
 * @returns Whether it is a PIN hash.
 */
export function isPinHash(value: unknown): value is TPinHash {
  return isObject(value)
    && typeof value.salt === "string"
    && typeof value.hash === "string"
    && Number.isInteger(value.iterations)
    && (value.iterations as number) > 0;
}

/**
 * Reads the settings out of a stored document, with defaults for anything missing or malformed.
 *
 * @param value The stored document.
 * @returns The settings.
 */
export function parseSettings(value: unknown): TSettings {
  const stored = isObject(value) ? value : {};

  return {
    pin: isPinHash(stored.pin) ? stored.pin : null,
    vault: isVault(stored.vault) ? stored.vault : null,
    theme: isOneOf(THEMES, stored.theme) ? stored.theme : DEFAULT_SETTINGS.theme,
    pinResets: Number.isSafeInteger(stored.pinResets) && (stored.pinResets as number) > 0 ? stored.pinResets as number : 0,
    sort: isOneOf(SORTS, stored.sort) ? stored.sort : DEFAULT_SETTINGS.sort,
    expireDays: readDays(stored.expireDays),
    expireSensitiveDays: readDays(stored.expireSensitiveDays),
    language: isLocale(stored.language) ? stored.language : null,
  };
}

/**
 * Applies changes to a stored settings document, keeping the keys this
 * version doesn't know, so settings saved by a newer version survive.
 *
 * @param stored The stored document.
 * @param patch The settings to change.
 * @returns The document to store.
 */
export function mergeSettings(stored: unknown, patch: Partial<TSettings>): Record<string, unknown> {
  return { ...(isObject(stored) ? stored : {}), ...patch };
}

/**
 * Merges settings changed on this device with the copy in sync, which another
 * device may have changed since: keys changed here win, the rest come from sync.
 * A PIN reset made here on top of one made elsewhere meanwhile counts as one
 * more, so the sensitive clips saved after that one (under whatever PIN it got)
 * go too, rather than stay open with the PIN this reset removes.
 *
 * @param local The value saved here.
 * @param base The value in sync when the change here began (`null` when sync had none), or `undefined` when it isn't known.
 * @param remote The value in sync now, or `undefined` when there is none.
 * @returns The value to write.
 */
export function mergeSettingsDoc(local: unknown, base: unknown, remote: unknown): unknown {
  if (base === undefined || remote === undefined || same(remote, base) || !isObject(local) || !isObject(remote)) {
    return local;
  }

  const before = isObject(base) ? base : {};
  const merged: Record<string, unknown> = { ...remote };

  for (const key of new Set([...Object.keys(local), ...Object.keys(before)])) {
    if (!(key in local)) {
      delete merged[key];
    }
    else if (!same(local[key], before[key])) {
      merged[key] = local[key];
    }
  }

  const resets = parseSettings(local).pinResets;

  if (resets > parseSettings(before).pinResets) {
    merged.pinResets = Math.max(resets, parseSettings(remote).pinResets + 1);
  }

  return merged;
}
