// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import { BACKUP_APP, backupName, parseBackup, toBackup } from "~/lib/clips/backup";
import { downloadBlob, downloadText } from "~/lib/download";

import { fields } from "./helpers";



afterEach(() => {
  vi.useRealTimers();
});

const clip = {
  ...fields("Body", { title: "Title", tags: ["work"], sensitive: true }),
  id: "abc",
  createdAt: 1,
  updatedAt: 2,
  location: "device" as const,
  keepOnDevice: true,
  pending: false,
  pinned: true,
  order: 4.5,
  usedAt: null,
  uses: 0,
  sealed: null,
  file: null,
  extra: { z: 1 },
};

describe("backup", () => {
  it("writes every clip with its details, and the theme, but never the PIN", () => {
    const backup = toBackup([clip], { theme: "dark" }, new Date(Date.UTC(2026, 11, 2)));

    expect(backup).toEqual({
      app: BACKUP_APP,
      version: 1,
      exportedAt: "2026-12-02T00:00:00.000Z",
      clips: [{ id: "abc", title: "Title", content: "Body", tags: ["work"], sensitive: true, createdAt: 1, updatedAt: 2, keepOnDevice: true, pinned: true, order: 4.5 }],
      settings: { theme: "dark" },
    });
    // No PIN, nor any of its hash: "pinned" is a clip's own field.
    expect(JSON.stringify(backup)).not.toMatch(/"pin"|salt|hash/u);
  });

  it("names the file after the local day", () => {
    expect(backupName(new Date(2026, 0, 5, 23, 59))).toBe("clave-2026-01-05.json");
  });

  it("downloads text through a temporary link, then lets the link go", () => {
    vi.useFakeTimers();

    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const revoke = vi.spyOn(URL, "revokeObjectURL");

    downloadText("clave.json", "{}", "application/json");

    expect(click).toHaveBeenCalledTimes(1);
    expect(document.querySelector("a[download]")).toBeNull();

    vi.advanceTimersByTime(10_000);
    expect(revoke).toHaveBeenCalledTimes(1);
  });
});

describe("the downloaded file", () => {
  it("holds the content as UTF-8, through a link on the page", async () => {
    vi.useFakeTimers();

    const blobs: Array<Blob> = [];
    const links: Array<{ connected: boolean; rel: string }> = [];

    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      blobs.push(blob as Blob);

      return "blob:clave";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) {
      links.push({ connected: this.isConnected, rel: this.rel });
    });

    downloadText("clave.json", "{\"a\":1}", "application/json");

    expect(blobs).toHaveLength(1);
    expect(await blobs[0]?.text()).toBe("{\"a\":1}");
    expect(blobs[0]?.type).toBe("application/json;charset=utf-8");
    expect(links).toEqual([{ connected: true, rel: "noopener" }]);
  });
});

describe("a clip's place in a backup", () => {
  it("takes only a number for it", () => {
    const backup = parseBackup(JSON.stringify({ app: "clave", version: 1, clips: [{ id: "a", content: "A", order: "5" }, { id: "b", content: "B", order: 5 }] }));

    expect(backup.clips.map(clip => clip.order)).toEqual([null, 5]);
  });
});

describe("downloading a file", () => {
  it("saves it through a link, under its name", () => {
    vi.useFakeTimers();

    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("notes.txt");
      expect(this.href).toMatch(/^blob:/);
    });
    const revoke = vi.spyOn(URL, "revokeObjectURL");

    downloadBlob("notes.txt", new Blob(["notes"]));
    expect(click).toHaveBeenCalledTimes(1);
    expect(document.querySelector("a[download]")).toBeNull();

    vi.advanceTimersByTime(10_000);
    expect(revoke).toHaveBeenCalledTimes(1);
  });
});
