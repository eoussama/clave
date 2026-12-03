import type { TSessionArea } from "../unlock";
import type { TClip, TClipFields } from "./model";
import type { TClipPatch, TClipRepository, TStorageStatus } from "./repository";
import type { TSettings, TSort, TTheme } from "./settings";

import { toError, tryCatch } from "@eoussama/core";

import { hashPin, PIN_ITERATIONS, verifyPin } from "../pin";

import { lock, unlock, UNLOCK_MS, unlockedFor } from "../unlock";
import { ClipError } from "./errors";
import { DEFAULT_SYNC_LIMITS } from "./limits";
import { DEFAULT_SETTINGS } from "./settings";



const REFRESH_DEBOUNCE_MS = 30;

export type TStoreOptions = {
  /** Keeps the PIN unlock between openings of the popup; without it, unlocking lasts while the popup is open. */
  session?: TSessionArea;
  /** Clock, replaceable in tests. */
  now?: () => number;
  /** PBKDF2 rounds for new PINs; lower only in tests. */
  pinIterations?: number;
};

const INITIAL_STATUS: TStorageStatus = {
  mode: "sync",
  pending: 0,
  synced: 0,
  deviceOnly: 0,
  keptOnDevice: 0,
  usage: { bytes: 0, quotaBytes: DEFAULT_SYNC_LIMITS.quotaBytes, items: 0, maxItems: DEFAULT_SYNC_LIMITS.maxItems, ratio: 0 },
  retryAt: null,
};

/**
 * Reactive clip list for the UI. Every action goes through the repository,
 * and the list reloads whenever storage changes, including changes made by
 * the background or another device.
 */
export class ClipStore {
  // Replaced whole on every reload, never changed in place, so they needn't be deeply reactive.
  clips = $state.raw<Array<TClip>>([]);
  status = $state.raw<TStorageStatus>(INITIAL_STATUS);
  settings = $state.raw<TSettings>({ ...DEFAULT_SETTINGS });
  /** The PIN was entered recently enough that sensitive clips are open. */
  unlocked = $state(false);
  /** A sync asked for is under way. */
  syncing = $state(false);
  /** Loaded from storage at least once: until then, an empty list doesn't mean there are no clips. */
  ready = $state(false);
  error = $state<Error | null>(null);

  /** Sensitive clips need the PIN: one is set, and it wasn't entered recently. */
  readonly locked = $derived(this.settings.pin !== null && !this.unlocked);

  private refreshTimer: ReturnType<typeof setTimeout> | undefined;
  // Locks sensitive clips again once the unlock runs out, even with the popup left open.
  private lockTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly now: () => number;

  /**
   * Creates a store.
   *
   * @param repository Where the clips are stored.
   * @param options Where the PIN unlock is kept, the clock and the PIN cost.
   */
  constructor(private readonly repository: TClipRepository, private readonly options: TStoreOptions = {}) {
    this.now = options.now ?? Date.now;
  }

  /**
   * Loads the clips and starts following storage changes.
   *
   * @returns A function that stops following them.
   */
  async start(): Promise<() => void> {
    const session = this.options.session;
    const [remaining] = await Promise.all([
      session === undefined ? 0 : unlockedFor(session, this.now()),
      this.refresh(),
    ]);

    this.stayUnlocked(remaining);
    this.ready = true;

    const unsubscribe = this.repository.subscribe((area) => {
      this.queueRefresh();

      // Another device may have freed sync space for clips waiting on this device (not the ones kept here).
      if (area === "sync" && this.status.deviceOnly - this.status.keptOnDevice > 0) {
        void this.flush();
      }
    });

    void this.flush();

    return () => {
      unsubscribe();
      clearTimeout(this.refreshTimer);
      clearTimeout(this.lockTimer);
    };
  }

  /**
   * Reloads the clips and status from storage.
   *
   * @returns Once reloaded.
   */
  async refresh(): Promise<void> {
    // A reload queued for a change already made is answered by this one.
    clearTimeout(this.refreshTimer);

    const [error, snapshot] = await tryCatch(async () => this.repository.load());

    if (error !== null) {
      this.error = toError(error);

      return;
    }

    this.clips = snapshot.clips;
    this.settings = snapshot.settings;
    this.status = snapshot.status;
    this.error = null;
  }

  /**
   * Saves a new clip.
   *
   * @param fields The clip's fields.
   * @returns The new clip.
   */
  async add(fields: TClipFields): Promise<TClip> {
    const clip = await this.repository.add(fields);

    await this.refresh();

    return clip;
  }

  /**
   * Changes a clip.
   *
   * @param id The clip ID.
   * @param patch The fields to change.
   * @returns Once saved.
   */
  async update(id: string, patch: TClipPatch): Promise<void> {
    await this.repository.update(id, patch);
    await this.refresh();
  }

  /**
   * Deletes a clip.
   *
   * @param id The clip ID.
   * @returns The removed clip, or `null` when it was already gone.
   */
  async remove(id: string): Promise<TClip | null> {
    const removed = await this.repository.remove(id);

    await this.refresh();

    return removed;
  }

  /**
   * Deletes several clips at once.
   *
   * @param ids The clip IDs.
   * @returns The clips removed, to put back with {@link restore}.
   */
  async removeMany(ids: ReadonlyArray<string>): Promise<Array<TClip>> {
    const removed = await this.repository.removeMany(ids);

    await this.refresh();

    return removed;
  }

  /**
   * Puts deleted clips back as they were: an undo.
   *
   * @param clips The clips removed.
   * @returns Once back.
   */
  async restore(clips: ReadonlyArray<TClip>): Promise<void> {
    await this.repository.restore(clips);
    await this.refresh();
  }

  /**
   * Moves clips in the user's own order.
   *
   * @param orders The new place of each, by ID.
   * @returns Once saved.
   */
  async reorder(orders: ReadonlyMap<string, number>): Promise<void> {
    await this.repository.reorder(orders);
    await this.refresh();
  }

  /**
   * Notes that a clip was copied or pasted, for the orders by use.
   *
   * @param id The clip ID.
   * @returns Once noted.
   */
  async markUsed(id: string): Promise<void> {
    await this.repository.markUsed(id);
    await this.refresh();
  }

  /**
   * Picks how the list is ordered, on every device.
   *
   * @param sort The order.
   * @returns Once saved.
   */
  async setSort(sort: TSort): Promise<void> {
    await this.repository.saveSettings({ sort });
    await this.refresh();
  }

  /**
   * Picks how long clips are kept, on every device; pinned clips always are.
   *
   * @param days Days for clips, or `null` to keep them.
   * @param sensitiveDays Days for sensitive clips, or `null` to keep them as long as the others.
   * @returns Once saved.
   */
  async setExpiry(days: number | null, sensitiveDays: number | null): Promise<void> {
    await this.repository.saveSettings({ expireDays: days, expireSensitiveDays: sensitiveDays });
    await this.refresh();
  }

  /**
   * Keeps a clip on this device, or syncs it again.
   *
   * @param id The clip ID.
   * @param synced Whether it should be synced.
   * @returns `null` once done, or why it couldn't be: no room in sync, or sync off in this browser.
   */
  async setSynced(id: string, synced: boolean): Promise<"sync-full" | "sync-unavailable" | null> {
    const [error] = await tryCatch(async () => this.repository.setSynced(id, synced));

    await this.refresh();

    if (error instanceof ClipError && (error.code === "sync-full" || error.code === "sync-unavailable")) {
      return error.code;
    }

    if (error !== null) {
      throw error;
    }

    return null;
  }

  /**
   * Opens sensitive clips with the PIN, for a while.
   *
   * @param pin The PIN typed.
   * @returns Whether the PIN was right (always true when there is no PIN).
   */
  async unlock(pin: string): Promise<boolean> {
    if (!(await this.pinMatches(pin))) {
      return false;
    }

    await this.markUnlocked();

    return true;
  }

  /**
   * Closes sensitive clips until the PIN is entered again.
   *
   * @returns Once locked.
   */
  async lock(): Promise<void> {
    this.stayUnlocked(0);

    if (this.options.session !== undefined) {
      await lock(this.options.session);
    }
  }

  /**
   * Sets or changes the PIN, which locks sensitive clips at once (it's asked
   * for from the next one shown). Changing it needs the current one.
   *
   * @param pin The new PIN.
   * @param current The current PIN, when one is set.
   * @returns Whether it was set (false when the current PIN is wrong).
   */
  // Stryker disable next-line StringLiteral: no PIN is the empty text, nor any other text that isn't a PIN.
  async setPin(pin: string, current = ""): Promise<boolean> {
    if (!(await this.pinMatches(current))) {
      return false;
    }

    await this.repository.saveSettings({ pin: await hashPin(pin, this.options.pinIterations ?? PIN_ITERATIONS) });
    await this.lock();
    await this.refresh();

    return true;
  }

  /**
   * Removes the PIN, which needs it once more.
   *
   * @param current The current PIN.
   * @returns Whether it was removed (false when the PIN is wrong).
   */
  async removePin(current: string): Promise<boolean> {
    if (!(await this.pinMatches(current))) {
      return false;
    }

    await this.repository.saveSettings({ pin: null });
    await this.refresh();

    return true;
  }

  /**
   * Picks the color scheme, on every device.
   *
   * @param theme The scheme, or the system's.
   * @returns Once saved.
   */
  async setTheme(theme: TTheme): Promise<void> {
    await this.repository.saveSettings({ theme });
    await this.refresh();
  }

  /**
   * Removes a forgotten PIN. The sensitive clips it guarded are deleted with
   * it, on every device, so a reset never opens them to whoever is at the keyboard.
   *
   * @returns Once done.
   */
  async resetPin(): Promise<void> {
    await this.repository.resetPin();
    await this.lock();
    await this.refresh();
  }

  /**
   * Syncs on demand: writes pending changes, and moves device-only clips to sync where they fit.
   *
   * @returns Once synced, or once the next attempt is planned.
   */
  async sync(): Promise<void> {
    this.syncing = true;
    await this.flush();
    this.syncing = false;
  }

  /**
   * Writes pending changes to sync now.
   *
   * @returns Once written, or once the next attempt is planned.
   */
  async flush(): Promise<void> {
    const [error] = await tryCatch(async () => this.repository.flush());

    await this.refresh();

    // After the refresh, which clears the error of a load that worked.
    if (error !== null) {
      this.error = toError(error);
    }
  }

  /**
   * Checks a PIN against the one set; with none set, any PIN does.
   *
   * @param pin The PIN entered.
   * @returns Whether it matches.
   */
  private async pinMatches(pin: string): Promise<boolean> {
    const stored = this.settings.pin;

    return stored === null || verifyPin(pin, stored);
  }

  /**
   * Unlocks sensitive clips for a while, or locks them now.
   *
   * @param ms How long they stay unlocked; 0 locks them.
   */
  private stayUnlocked(ms: number): void {
    clearTimeout(this.lockTimer);
    this.unlocked = ms > 0;

    if (ms > 0) {
      this.lockTimer = setTimeout(() => (this.unlocked = false), ms);
    }
  }

  private async markUnlocked(): Promise<void> {
    this.stayUnlocked(UNLOCK_MS);

    if (this.options.session !== undefined) {
      await unlock(this.options.session, this.now());
    }
  }

  private queueRefresh(): void {
    clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => void this.refresh(), REFRESH_DEBOUNCE_MS);
  }
}
