// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import { BACKUP_APP, backupName, toBackup } from "~/lib/clips/backup";
import { downloadText } from "~/lib/download";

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
  extra: { z: 1 },
};

describe("backup", () => {
  it("writes every clip with its details, and the theme, but never the PIN", () => {
    const backup = toBackup([clip], { theme: "dark" }, new Date(Date.UTC(2026, 11, 2)));

    expect(backup).toEqual({
      app: BACKUP_APP,
      version: 1,
      exportedAt: "2026-12-02T00:00:00.000Z",
      clips: [{ id: "abc", title: "Title", content: "Body", tags: ["work"], sensitive: true, createdAt: 1, updatedAt: 2, keepOnDevice: true }],
      settings: { theme: "dark" },
    });
    expect(JSON.stringify(backup)).not.toContain("pin");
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
