import { describe, expect, it } from "vitest";

import { createVault, isVault, openText, openVault, rekeyVault, sealText } from "~/lib/vault";



// Few rounds, for speed: the real ones come from the PIN settings.
const ROUNDS = 1_000;

describe("the vault", () => {
  it("seals content with the public key alone, and opens it with the PIN only", async () => {
    const vault = await createVault("4821", ROUNDS);
    const sealed = await sealText("hunter2 ✓", vault.publicKey);

    expect(sealed).not.toContain("hunter2");
    expect(await sealText("hunter2 ✓", vault.publicKey)).not.toBe(sealed);

    const key = await openVault(vault, "4821");

    expect(key).not.toBeNull();
    expect(await openText(sealed, key!)).toBe("hunter2 ✓");
    expect(await openVault(vault, "0000")).toBeNull();
  });

  it("opens nothing sealed for another vault, or damaged", async () => {
    const mine = await createVault("4821", ROUNDS);
    const other = await createVault("4821", ROUNDS);
    const sealed = await sealText("secret", other.publicKey);
    const key = (await openVault(mine, "4821"))!;

    expect(await openText(sealed, key)).toBeNull();
    expect(await openText("not base64!", key)).toBeNull();
  });

  it("moves to a new PIN without touching what's sealed", async () => {
    const vault = await createVault("1111", ROUNDS);
    const sealed = await sealText("kept", vault.publicKey);
    const moved = await rekeyVault(vault, (await openVault(vault, "1111"))!, "2222", ROUNDS);

    expect(moved.publicKey).toBe(vault.publicKey);
    expect(await openVault(moved, "1111")).toBeNull();
    expect(await openText(sealed, (await openVault(moved, "2222"))!)).toBe("kept");
  });

  it("seals long content", async () => {
    const vault = await createVault("4821", ROUNDS);
    const long = "x".repeat(200_000);

    expect(await openText(await sealText(long, vault.publicKey), (await openVault(vault, "4821"))!)).toBe(long);
  });

  it("tells a stored vault", async () => {
    const vault = await createVault("4821", ROUNDS);

    expect(isVault(vault)).toBe(true);
    expect(isVault({ ...vault, iterations: 0 })).toBe(false);
    expect(isVault({ ...vault, iterations: 1.5 })).toBe(false);
    expect(isVault({ ...vault, publicKey: 1 })).toBe(false);
    expect(isVault({ ...vault, privateKey: null })).toBe(false);
    expect(isVault({ ...vault, salt: undefined })).toBe(false);
    expect(isVault("vault")).toBe(false);
  });
});
