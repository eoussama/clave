// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

import { parseSettings } from "~/lib/clips/settings";
import { applyCachedTheme, applyTheme } from "~/lib/theme";



/**
 * An in-memory page storage.
 *
 * @returns The storage and its contents.
 */
function cache(): { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void; data: Map<string, string> } {
  const data = new Map<string, string>();

  return { data, getItem: key => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

describe("theme", () => {
  it("sets a picked scheme on the page, follows the system otherwise, and remembers it", () => {
    const root = document.createElement("html");
    const storage = cache();

    applyTheme(root, "dark", storage);
    expect(root.dataset.theme).toBe("dark");
    expect(storage.data.get("clave:theme")).toBe("dark");

    applyTheme(root, "system", storage);
    expect(root.dataset.theme).toBeUndefined();

    applyTheme(root, "light");
    expect(root.dataset.theme).toBe("light");
  });

  it("puts back the scheme remembered from last time, ignoring anything else", () => {
    const root = document.createElement("html");
    const storage = cache();

    applyCachedTheme(root, storage);
    expect(root.dataset.theme).toBeUndefined();

    storage.setItem("clave:theme", "neon");
    applyCachedTheme(root, storage);
    expect(root.dataset.theme).toBeUndefined();

    storage.setItem("clave:theme", "dark");
    applyCachedTheme(root, storage);
    expect(root.dataset.theme).toBe("dark");
  });

  it("still applies the scheme when page storage is off", () => {
    const root = document.createElement("html");
    const deny = (): never => {
      throw new Error("Denied");
    };
    const broken = { getItem: vi.fn(deny), setItem: vi.fn(deny) };

    applyTheme(root, "dark", broken);
    expect(root.dataset.theme).toBe("dark");
    expect(() => applyCachedTheme(root, broken)).not.toThrow();
  });

  it("reads the scheme from the settings, the system's by default", () => {
    expect(parseSettings({ theme: "dark" }).theme).toBe("dark");
    expect(parseSettings({ theme: "neon" }).theme).toBe("system");
    expect(parseSettings({}).theme).toBe("system");
  });
});
