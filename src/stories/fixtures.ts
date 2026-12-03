import type { TClip } from "~/lib/clips/model";
import type { TStorageStatus } from "~/lib/clips/repository";



const NOW = Date.UTC(2026, 11, 1, 9, 30);

/**
 * Builds a clip for a story.
 *
 * @param overrides Fields to change from the plain default.
 * @returns The clip.
 */
export function makeClip(overrides: Partial<TClip> = {}): TClip {
  return {
    id: "a1b2c3d4e5",
    title: "Lorem ipsum",
    content: "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed.",
    tags: ["grape", "apple", "orange", "banana"],
    sensitive: false,
    createdAt: NOW,
    updatedAt: NOW,
    location: "sync",
    keepOnDevice: false,
    pending: false,
    pinned: false,
    order: null,
    usedAt: null,
    uses: 0,
    sealed: null,
    extra: {},
    ...overrides,
  };
}

const MINUTE = 60_000;

/** A few clips of every kind, newest first, as the list shows them. */
export const CLIPS: ReadonlyArray<TClip> = [
  makeClip({ id: "c000000007", title: "Phone", content: "+212 600 000 000", tags: ["number"], createdAt: NOW - 2 * MINUTE }),
  makeClip({ id: "c000000006", title: "", content: "https://github.com/eoussama/clave", tags: ["link"], createdAt: NOW - 25 * MINUTE }),
  makeClip({ id: "c000000005", title: "Lorem ipsum", createdAt: NOW - 3 * 60 * MINUTE }),
  makeClip({ id: "c000000004", title: "Address", content: "221B Baker Street, London", tags: ["home"], createdAt: NOW - 20 * 60 * MINUTE, location: "device" }),
  makeClip({ id: "c000000003", title: "", content: "npm i -D @eoussama/dx", tags: [], createdAt: NOW - 2 * 24 * 60 * MINUTE }),
  makeClip({ id: "c000000002", title: "Work email", content: "oussama@example.com", tags: ["email"], createdAt: NOW - 5 * 24 * 60 * MINUTE }),
  makeClip({ id: "c000000001", title: "Wi-Fi", content: "correct-horse-battery-staple", tags: ["password"], sensitive: true, createdAt: NOW - 9 * 24 * 60 * MINUTE }),
];

/** Sync on, with a dozen clips in it and one kept on the device. */
export const SYNC_STATUS: TStorageStatus = {
  mode: "sync",
  pending: 0,
  synced: 12,
  deviceOnly: 1,
  keptOnDevice: 1,
  usage: { bytes: 18_432, quotaBytes: 102_400, items: 13, maxItems: 512, ratio: 0.18 },
  retryAt: null,
};
