import { describe, expect, it, vi } from "vitest";

import { copyText } from "~/lib/clipboard";



describe("clipboard", () => {
  it("copies text, and says when it couldn't", async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Denied"));

    expect(await copyText("Hello", { writeText })).toBe(true);
    expect(writeText).toHaveBeenCalledWith("Hello");
    expect(await copyText("Hello", { writeText })).toBe(false);
  });

  it("gives up where there is no clipboard", async () => {
    expect(await copyText("Hello", undefined)).toBe(false);
  });

  it("uses the browser's clipboard by default", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal("navigator", { clipboard: { writeText } });
    expect(await copyText("Default")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("Default");
    vi.unstubAllGlobals();
  });
});

describe("clipboard without a navigator", () => {
  it("says it couldn't copy", async () => {
    vi.stubGlobal("navigator", undefined);

    await expect(copyText("text")).resolves.toBe(false);

    vi.unstubAllGlobals();
  });
});
