import type { TLocale } from "../locale";
import type { TSessionArea } from "../unlock";
import type { TFileStore } from "./files";
import type { TClip, TClipFields, TClipFile } from "./model";
import type { TClipPatch, TClipRepository, TStorageStatus } from "./repository";
import type { TSettings, TSort, TTheme } from "./settings";

import { toError, tryCatch } from "@eoussama/core";

import { hashPin, PIN_ITERATIONS, verifyPin } from "../pin";

import { lock, unlock, UNLOCK_MS, unlockedFor, unlockedKey } from "../unlock";
import { createVault, openText, openVault, rekeyVault } from "../vault";
import { ClipError } from "./errors";
import { FILE_GRACE_MS } from "./files";
import { DEFAULT_SYNC_LIMITS } from "./limits";
import { createId } from "./model";
import { DEFAULT_SETTINGS } from "./settings";



const REFRESH_DEBOUNCE_MS = 30;

export type TStoreOptions = {
  /** Keeps the PIN unlock between openings of the popup; without it, unlocking lasts while the popup is open. */
  session?: TSessionArea;
  /** Clock, replaceable in tests. */
  now?: () => number;
  /** PBKDF2 rounds for new PINs; lower only in tests. */
  pinIterations?: number;
  /** Where files' bytes are kept; without it, files can't be saved. */
  files?: TFileStore;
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
  // The vault's private key while unlocked, and the sealed contents it opened, each opened once.
  private vaultKey: string | null = null;
  private opened: Record<string, string> = {};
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
    const [remaining, key] = await Promise.all([
      session === undefined ? 0 : unlockedFor(session, this.now()),
      session === undefined ? null : unlockedKey(session),
    ]);

    // Still unlocked from an earlier opening: the vault's key comes back with it.
    this.vaultKey = remaining > 0 ? key : null;
    await this.refresh();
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
    // The bytes of files deleted a while ago go too.
    // Stryker disable next-line ArrowFunction: what a failed prune comes to is never read.
    void this.pruneFiles().catch(() => 0);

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

    this.clips = await this.openSealed(snapshot.clips);
    this.settings = snapshot.settings;
    this.status = snapshot.status;
    this.error = null;
  }

  /**
   * Saves a new clip.
   *
   * @param fields The clip's fields.
   * @param id The ID to save it under, when made ahead (a file's).
   * @returns The new clip.
   */
  async add(fields: TClipFields, id?: string): Promise<TClip> {
    const clip = await this.repository.add(fields, id);

    await this.refresh();

    return clip;
  }

  /**
   * Saves a file (a screenshot, an image, any file) as a clip, on this device
   * only, tagged "image" or "file".
   *
   * @param file What's known of the file.
   * @param blob Its bytes.
   * @returns The new clip.
   * @throws {ClipError} `file` when there's nowhere to keep files.
   */
  async addFile(file: TClipFile, blob: Blob): Promise<TClip> {
    const files = this.options.files;

    if (files === undefined) {
      throw new ClipError("file");
    }

    const id = createId();

    // The bytes first: a popup closed midway leaves bytes with no clip, which a prune clears, never a clip with no bytes.
    await files.put(id, blob);

    // Stryker disable next-line BooleanLiteral: the repository never makes a file sensitive, whatever it's asked.
    return this.add({ title: "", content: file.name, tags: [file.type.startsWith("image/") ? "image" : "file"], sensitive: false, file }, id);
  }

  /**
   * Reads a file clip's bytes.
   *
   * @param id The clip ID.
   * @returns The bytes, or `null` when they're gone.
   */
  async fileOf(id: string): Promise<Blob | null> {
    return this.options.files?.get(id) ?? null;
  }

  /**
   * Deletes the bytes of file clips that are gone, once they've been gone a while.
   *
   * @returns How many were deleted.
   */
  async pruneFiles(): Promise<number> {
    // A list for this one call, not state: nothing watches it.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const kept = new Set(this.clips.map(clip => clip.id));

    return this.options.files?.prune(kept, this.now() - FILE_GRACE_MS) ?? 0;
  }

  /**
   * Changes a clip.
   *
   * @param id The clip ID.
   * @param patch The fields to change.
   * @returns Once saved.
   */
  async update(id: string, patch: TClipPatch): Promise<void> {
    const clip = this.clips.find(item => item.id === id);
    // Made plain, a sealed clip needs its content back in the clear: the one opened here.
    const plain = clip?.sealed != null && patch.sensitive === false && patch.content === undefined ? { content: clip.content } : {};

    await this.repository.update(id, { ...patch, ...plain });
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
    if (!(await this.tryPin(pin))) {
      return false;
    }

    await this.markUnlocked();
    // A sensitive clip saved in the clear, by a device that hadn't heard of the PIN yet, is sealed now.
    await this.repository.sealAll();
    await this.refresh();

    return true;
  }

  /**
   * Closes sensitive clips until the PIN is entered again.
   *
   * @returns Once locked.
   */
  async lock(): Promise<void> {
    this.stayUnlocked(0);
    this.forgetKey();

    if (this.options.session !== undefined) {
      await lock(this.options.session);
    }

    // Opened contents go back out of sight.
    this.clips = this.clips.map(clip => (clip.sealed === null ? clip : { ...clip, content: "" }));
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
    if (!(await this.tryPin(current))) {
      return false;
    }

    const iterations = this.iterations;
    const { vault } = this.settings;
    // A new PIN gets a new vault; a changed one keeps the vault, its key sealed again under the new PIN.
    // Stryker disable next-line ConditionalExpression,LogicalOperator: the PIN just checked opened the vault, so a vault comes with its key.
    const next = vault === null || this.vaultKey === null ? await createVault(pin, iterations) : await rekeyVault(vault, this.vaultKey, pin, iterations);

    await this.repository.saveSettings({ pin: await hashPin(pin, iterations), vault: next });
    // Sensitive clips held in the clear until now are sealed with it.
    await this.repository.sealAll();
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
    if (!(await this.tryPin(current))) {
      return false;
    }

    const key = this.vaultKey;

    // Without a PIN, nothing can open a sealed clip: each is opened back into the clear first.
    // Stryker disable next-line ConditionalExpression: without a key there's no vault, so nothing sealed to open.
    if (key !== null) {
      await this.repository.unsealAll(async sealed => openText(sealed, key));
    }

    await this.repository.saveSettings({ pin: null, vault: null });
    this.forgetKey();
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
   * Picks the language Clave shows in, on every device.
   *
   * @param language The language, or `null` for each browser's own.
   * @returns Once saved.
   */
  async setLanguage(language: TLocale | null): Promise<void> {
    await this.repository.saveSettings({ language });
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
   * Checks a PIN against the one set (with none set, any PIN does), keeping the vault's key it opens.
   * With a vault, opening it is the check: one slow derivation, not two. A PIN set before
   * sealing came is checked against its hash, and gets its vault once entered.
   *
   * @param pin The PIN entered.
   * @returns Whether it matches.
   */
  private async tryPin(pin: string): Promise<boolean> {
    const { pin: stored, vault } = this.settings;

    if (stored === null) {
      return true;
    }

    if (vault !== null) {
      this.vaultKey = await openVault(vault, pin);

      return this.vaultKey !== null;
    }

    if (!(await verifyPin(pin, stored))) {
      return false;
    }

    // Set before sealing came: its vault now, with the sensitive clips sealed.
    const made = await createVault(pin, this.iterations);

    this.vaultKey = await openVault(made, pin);
    await this.repository.saveSettings({ vault: made });
    // Known here at once, so a PIN changed right after keeps this vault rather than making another.
    this.settings = { ...this.settings, vault: made };
    await this.repository.sealAll();

    return true;
  }

  /**
   * Opens the sealed clips the vault's key can open; the others keep an empty content.
   *
   * @param clips The clips, as stored.
   * @returns The clips, those sealed opened while unlocked.
   */
  private async openSealed(clips: Array<TClip>): Promise<Array<TClip>> {
    const key = this.vaultKey;

    // Stryker disable next-line ConditionalExpression,LogicalOperator,BlockStatement: only spares the work; without the key, or anything sealed, nothing opens anyway.
    if (key === null || !clips.some(clip => clip.sealed !== null)) {
      return clips;
    }

    return Promise.all(clips.map(async (clip) => {
      // Stryker disable next-line ConditionalExpression,BlockStatement: only spares the work; a clip held in the clear has nothing to open.
      if (clip.sealed === null) {
        return clip;
      }

      const content = this.opened[clip.sealed] ?? await openText(clip.sealed, key);

      if (content === null) {
        return clip;
      }

      this.opened[clip.sealed] = content;

      return { ...clip, content };
    }));
  }

  /**
   * How costly the PIN's hash and key are to draw.
   *
   * @returns PBKDF2 rounds.
   */
  private get iterations(): number {
    return this.options.pinIterations ?? PIN_ITERATIONS;
  }

  /** Forgets the vault's key, and what it opened. */
  private forgetKey(): void {
    this.vaultKey = null;
    this.opened = {};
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
      // Run out: locked again, the key forgotten and opened contents hidden.
      this.lockTimer = setTimeout(() => void this.lock(), ms);
    }
  }

  private async markUnlocked(): Promise<void> {
    this.stayUnlocked(UNLOCK_MS);

    if (this.options.session !== undefined) {
      await unlock(this.options.session, this.now(), this.vaultKey);
    }
  }

  private queueRefresh(): void {
    clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => void this.refresh(), REFRESH_DEBOUNCE_MS);
  }
}
