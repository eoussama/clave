import { describe, expect, it } from "vitest";

import { drawQr } from "~/lib/qr";



describe("qR codes", () => {
  it("draws the dark modules as one path, inside a quiet border", () => {
    const drawing = drawQr("https://clave.ouss.es")!;

    // The smallest code that holds it is 25 modules wide, with 4 on each side.
    expect(drawing.size).toBe(25 + 8);
    // The finder pattern's top-left corner is dark.
    expect(drawing.path.startsWith("M4 4h1v1h-1z")).toBe(true);
    expect(drawing.path).toMatch(/^(?:M\d+ \d+h1v1h-1z)+$/u);
  });

  it("has nothing to draw for text too long for a QR code", () => {
    expect(drawQr("x".repeat(5_000))).toBeNull();
  });
});
