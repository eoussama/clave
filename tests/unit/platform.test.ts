import { describe, expect, it } from "vitest";

import { isMobile } from "~/lib/platform";



describe("telling a phone from a computer", () => {
  it("tells Firefox and Edge for Android", () => {
    expect(isMobile({ userAgent: "Mozilla/5.0 (Android 14; Mobile; rv:142.0) Gecko/142.0 Firefox/142.0" })).toBe(true);
    expect(isMobile({ userAgent: "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 EdgA/140.0.0.0" })).toBe(true);
  });

  it("believes the browser when it says it is mobile", () => {
    expect(isMobile({ userAgent: "Mozilla/5.0", userAgentData: { mobile: true } })).toBe(true);
  });

  it("tells computers", () => {
    expect(isMobile({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0" })).toBe(false);
    expect(isMobile({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", userAgentData: { mobile: false } })).toBe(false);
  });
});
