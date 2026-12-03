import { describe, expect, it } from "vitest";

import { isPinHash, mergeSettings, mergeSettingsDoc, parseSettings, SORTS, THEMES } from "~/lib/clips/settings";
import { hashPin, isValidPin, PIN_LIMITS, verifyPin } from "~/lib/pin";
import { isUnlocked, lock, unlock, UNLOCK_MS, unlockedFor, unlockedKey } from "~/lib/unlock";

import { memoryArea } from "./helpers";



describe("pin", () => {
  it("accepts PINs within the length limits", () => {
    expect(isValidPin("1".repeat(PIN_LIMITS.minLength))).toBe(true);
    expect(isValidPin("1".repeat(PIN_LIMITS.maxLength))).toBe(true);
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("1".repeat(PIN_LIMITS.maxLength + 1))).toBe(false);
  });

  it("stores a salted hash, never the PIN, and checks PINs against it", async () => {
    const stored = await hashPin("4821", 1_000);

    expect(stored.iterations).toBe(1_000);
    expect(JSON.stringify(stored)).not.toContain("4821");
    expect(await verifyPin("4821", stored)).toBe(true);
    expect(await verifyPin("4822", stored)).toBe(false);
    expect(await verifyPin("", stored)).toBe(false);
  });

  it("salts every hash differently", async () => {
    const [one, two] = await Promise.all([hashPin("same", 1_000), hashPin("same", 1_000)]);

    expect(one.salt).not.toBe(two.salt);
    expect(one.hash).not.toBe(two.hash);
  });

  it("refuses a stored hash of the wrong length", async () => {
    const stored = await hashPin("4821", 1_000);

    expect(await verifyPin("4821", { ...stored, hash: btoa("short") })).toBe(false);
    expect(await verifyPin("4821", { ...stored, hash: btoa("x".repeat(40)) })).toBe(false);
  });

  it("uses a costly hash by default", async () => {
    expect((await hashPin("4821")).iterations).toBeGreaterThanOrEqual(300_000);
  }, 20_000);
});

describe("settings", () => {
  const pin = { salt: "c2FsdA==", hash: "aGFzaA==", iterations: 10 };

  it("reads settings, with defaults for anything missing or malformed", () => {
    expect(parseSettings({ pin })).toEqual({ pin, theme: "system", pinResets: 0, sort: "newest", expireDays: null, expireSensitiveDays: null, vault: null, language: null });
    expect(parseSettings({ pin: { salt: 1 } })).toEqual({ pin: null, theme: "system", pinResets: 0, sort: "newest", expireDays: null, expireSensitiveDays: null, vault: null, language: null });
    expect(parseSettings("nonsense")).toEqual({ pin: null, theme: "system", pinResets: 0, sort: "newest", expireDays: null, expireSensitiveDays: null, vault: null, language: null });
    expect(isPinHash({ ...pin, iterations: 0 })).toBe(false);
    expect(isPinHash({ ...pin, iterations: 1.5 })).toBe(false);
  });

  it("reads the order of the list and how long clips are kept, from the choices offered only", () => {
    expect(parseSettings({ sort: "title", expireDays: 30, expireSensitiveDays: 1 })).toMatchObject({ sort: "title", expireDays: 30, expireSensitiveDays: 1 });
    expect(parseSettings({ sort: "random", expireDays: 2, expireSensitiveDays: "1" })).toMatchObject({ sort: "newest", expireDays: null, expireSensitiveDays: null });
  });

  it("reads the language picked, one of Clave's, or none to follow the browser's", () => {
    expect(parseSettings({ language: "pt_BR" }).language).toBe("pt_BR");
    expect(parseSettings({ language: "ja" }).language).toBeNull();
    expect(parseSettings({}).language).toBeNull();
  });

  it("keeps settings this version doesn't know when changing others", () => {
    expect(mergeSettings({ future: true, pin }, { pin: null })).toEqual({ future: true, pin: null });
    expect(mergeSettings(undefined, { pin })).toEqual({ pin });
  });

  it("merges a change made here with changes made on another device since", () => {
    const base = { a: 1, b: 1, c: 1 };
    const local = { a: 2, b: 1 };
    const remote = { a: 1, b: 3, c: 1, d: 4 };

    // Changed here wins, changed there stays, deleted here goes, added there stays.
    expect(mergeSettingsDoc(local, base, remote)).toEqual({ a: 2, b: 3, d: 4 });
  });

  it("writes the local value when there is nothing to merge with", () => {
    const local = { a: 1 };

    expect(mergeSettingsDoc(local, undefined, { a: 2 })).toBe(local);
    expect(mergeSettingsDoc(local, {}, undefined)).toBe(local);
    expect(mergeSettingsDoc(local, { a: 0 }, { a: 0 })).toBe(local);
    expect(mergeSettingsDoc("broken", { a: 0 }, { a: 2 })).toBe("broken");
    expect(mergeSettingsDoc(local, null, { a: 2, b: 3 })).toEqual({ a: 1, b: 3 });
  });
});

describe("unlock", () => {
  it("unlocks for a while, then locks again, or on request", async () => {
    const session = memoryArea("session");

    expect(await isUnlocked(session, 1_000)).toBe(false);

    await unlock(session, 1_000);
    expect(await isUnlocked(session, 1_000 + UNLOCK_MS - 1)).toBe(true);
    expect(await isUnlocked(session, 1_000 + UNLOCK_MS)).toBe(false);

    await unlock(session, 1_000);
    await lock(session);
    expect(await isUnlocked(session, 1_000)).toBe(false);
  });
});

describe("settings edge cases", () => {
  it("only takes a PIN hash with a text salt and hash", () => {
    expect(isPinHash({ salt: 1, hash: "h", iterations: 1 })).toBe(false);
    expect(isPinHash({ salt: "s", hash: 1, iterations: 1 })).toBe(false);
    expect(isPinHash({ salt: "s", hash: "h", iterations: 1 })).toBe(true);
  });

  it("lists the schemes in the order the settings show them", () => {
    expect(THEMES).toEqual(["system", "light", "dark"]);
  });

  it("keeps the value saved here as it is when sync is unknown or unchanged", () => {
    const local = { theme: "dark" };

    expect(mergeSettingsDoc(local, undefined, { theme: "light", extra: 1 })).toBe(local);
    expect(mergeSettingsDoc(local, { theme: "light" }, { theme: "light" })).toBe(local);
  });

  it("drops a key removed here, rather than keeping it empty", () => {
    const pin = { salt: "s", hash: "h", iterations: 1 };

    expect(mergeSettingsDoc({}, { pin }, { pin, theme: "dark" })).toStrictEqual({ theme: "dark" });
  });
});

describe("unlock edge cases", () => {
  it("lasts 15 minutes, kept under its own key", async () => {
    const session = memoryArea();

    expect(UNLOCK_MS).toBe(15 * 60 * 1_000);

    await unlock(session, 1_000);

    expect(await session.get("unlockedUntil")).toEqual({ unlockedUntil: 1_000 + UNLOCK_MS });
  });

  it("only believes a time", async () => {
    const session = memoryArea();

    await session.set({ unlockedUntil: "99999999999999" });

    expect(await isUnlocked(session, 1_000)).toBe(false);
  });
});

describe("time left on the unlock", () => {
  it("counts down to 0", async () => {
    const session = memoryArea();

    expect(await unlockedFor(session, 0)).toBe(0);

    await unlock(session, 1_000);
    expect(await unlockedFor(session, 1_000)).toBe(UNLOCK_MS);
    expect(await unlockedFor(session, 1_000 + UNLOCK_MS - 1)).toBe(1);
    expect(await unlockedFor(session, 1_000 + UNLOCK_MS)).toBe(0);
  });
});

describe("the orders offered", () => {
  it("lists them in the order the menu shows them", () => {
    expect(SORTS).toEqual(["newest", "oldest", "used", "frequent", "title", "custom"]);
  });
});

describe("the vault's key while unlocked", () => {
  it("keeps the key only when there is one, and believes only text", async () => {
    const area = memoryArea("session");

    await unlock(area, 0);
    expect(area.data.has("vaultKey")).toBe(false);
    expect(await unlockedKey(area)).toBeNull();

    await unlock(area, 0, "key");
    expect(await unlockedKey(area)).toBe("key");

    await area.set({ vaultKey: 5 });
    expect(await unlockedKey(area)).toBeNull();
  });

  it("only counts down from a time", async () => {
    const area = memoryArea("session");

    await area.set({ unlockedUntil: "999999" });
    expect(await unlockedFor(area, 0)).toBe(0);
  });
});
