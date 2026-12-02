import type { TClip } from "~/lib/clips/model";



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
    extra: {},
    ...overrides,
  };
}

/** A few clips of every kind, newest first, as the list shows them. */
export const CLIPS: ReadonlyArray<TClip> = [
  makeClip({ id: "c000000005", title: "Lorem ipsum", createdAt: NOW - 10_000 }),
  makeClip({ id: "c000000004", title: "Address", content: "221B Baker Street, London", tags: ["home"], createdAt: NOW - 20_000, location: "device" }),
  makeClip({ id: "c000000003", title: "", content: "npm i -D @eoussama/dx", tags: [], createdAt: NOW - 30_000 }),
  makeClip({ id: "c000000002", title: "Work email", content: "oussama@example.com", tags: ["email"], createdAt: NOW - 40_000 }),
  makeClip({ id: "c000000001", title: "Wi-Fi", content: "correct-horse-battery-staple", tags: ["password"], sensitive: true, createdAt: NOW - 50_000 }),
];
