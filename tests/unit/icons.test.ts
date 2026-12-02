import { describe, expect, it } from "vitest";

import { ICONS } from "~/lib/components/icons/icons";



describe("icons", () => {
  it("has a view box and a path for every icon", () => {
    for (const [name, icon] of Object.entries(ICONS)) {
      expect(icon.viewBox, name).toMatch(/^0 0 \d+ \d+$/);
      expect(icon.path.length, name).toBeGreaterThan(0);
    }
  });
});
