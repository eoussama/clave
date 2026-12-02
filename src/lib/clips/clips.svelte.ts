import type { TClip, TClipFields } from "./model";
import type { TClipPatch, TClipRepository, TStorageStatus } from "./repository";

import { toError, tryCatch } from "@eoussama/core";

import { DEFAULT_SYNC_LIMITS } from "./limits";



const REFRESH_DEBOUNCE_MS = 30;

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
  clips = $state<Array<TClip>>([]);
  status = $state<TStorageStatus>(INITIAL_STATUS);
  /** Loaded from storage at least once: until then, an empty list doesn't mean there are no clips. */
  ready = $state(false);
  error = $state<Error | null>(null);

  private refreshTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Creates a store.
   *
   * @param repository Where the clips are stored.
   */
  constructor(private readonly repository: TClipRepository) {}

  /**
   * Loads the clips and starts following storage changes.
   *
   * @returns A function that stops following them.
   */
  async start(): Promise<() => void> {
    await this.refresh();
    this.ready = true;

    const unsubscribe = this.repository.subscribe((area) => {
      this.queueRefresh();

      // Another device may have freed sync space for device-only clips.
      if (area === "sync" && this.status.deviceOnly > 0) {
        void this.flush();
      }
    });

    void this.flush();

    return () => {
      unsubscribe();
      clearTimeout(this.refreshTimer);
    };
  }

  /**
   * Reloads the clips and status from storage.
   *
   * @returns Once reloaded.
   */
  async refresh(): Promise<void> {
    const [error, snapshot] = await tryCatch(async () => this.repository.load());

    if (error !== null) {
      this.error = toError(error);

      return;
    }

    this.clips = snapshot.clips;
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

  private queueRefresh(): void {
    clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => void this.refresh(), REFRESH_DEBOUNCE_MS);
  }
}
