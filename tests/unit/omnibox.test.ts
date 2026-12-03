import { describe, expect, it, vi } from "vitest";

import { escapeMarkup, OMNIBOX_LIMIT, OMNIBOX_REQUEST, omniboxRequest, suggestClips, takeOmniboxRequest } from "~/lib/omnibox";
import { makeClip } from "~/stories/fixtures";

import { memoryArea } from "./helpers";



describe("the address bar", () => {
  it("escapes what Chrome reads as markup", () => {
    expect(escapeMarkup(`<b>"Tom" & 'Jerry'</b>`)).toBe("&lt;b&gt;&quot;Tom&quot; &amp; &apos;Jerry&apos;&lt;/b&gt;");
  });

  it("suggests the newest clips that match, a hidden one's content masked, a few at most", () => {
    const clips = [
      makeClip({ id: "a", title: "Work email", content: "me@work.com", createdAt: 1 }),
      makeClip({ id: "b", title: "", content: "Lunch\nat noon <b>", createdAt: 2 }),
      makeClip({ id: "c", title: "Wi-Fi", content: "hunter2", sensitive: true, createdAt: 3 }),
    ];

    expect(suggestClips(clips, "work", true)).toEqual([{ content: "clip:a", description: "Work email — me@work.com" }]);
    expect(suggestClips(clips, "lunch", true)).toEqual([{ content: "clip:b", description: "Lunch at noon &lt;b&gt;" }]);
    expect(suggestClips(clips, "lunch", false)).toEqual([{ content: "clip:b", description: "Lunch at noon <b>" }]);
    expect(suggestClips(clips, "wi-fi", false)).toEqual([{ content: "clip:c", description: "Wi-Fi — •••••••" }]);
    expect(suggestClips(Array.from({ length: 10 }, (_, index) => makeClip({ id: `x${index}`, title: "Same" })), "same", false)).toHaveLength(OMNIBOX_LIMIT);
  });

  it("turns what was entered into a request: a clip picked, or a search", () => {
    expect(omniboxRequest("clip:abc", 5)).toEqual({ query: "", clipId: "abc", at: 5 });
    expect(omniboxRequest("  wifi ", 5)).toEqual({ query: "wifi", clipId: null, at: 5 });
  });

  it("hands a fresh request to the popup once, and drops a stale or broken one", async () => {
    const session = memoryArea("session");

    expect(await takeOmniboxRequest(session, 0)).toBeNull();

    await session.set({ [OMNIBOX_REQUEST]: { query: "wifi", clipId: null, at: 1_000 } });
    expect(await takeOmniboxRequest(session, 31_000)).toEqual({ query: "wifi", clipId: null, at: 1_000 });
    expect(await takeOmniboxRequest(session, 31_000)).toBeNull();

    await session.set({ [OMNIBOX_REQUEST]: { query: "", clipId: "abc", at: 1_000 } });
    expect(await takeOmniboxRequest(session, 31_001)).toBeNull();
    expect(session.data.has(OMNIBOX_REQUEST)).toBe(false);

    await session.set({ [OMNIBOX_REQUEST]: { query: "", clipId: "abc", at: 1_000 } });
    expect(await takeOmniboxRequest(session, 2_000)).toEqual({ query: "", clipId: "abc", at: 1_000 });

    await session.set({ [OMNIBOX_REQUEST]: { query: "", clipId: 3, at: 1_000 } });
    expect(await takeOmniboxRequest(session, 1_000)).toEqual({ query: "", clipId: null, at: 1_000 });

    for (const broken of ["nonsense", { query: 3, at: 1 }, { query: "", at: "1" }]) {
      await session.set({ [OMNIBOX_REQUEST]: broken });
      expect(await takeOmniboxRequest(session, 1)).toBeNull();
    }
  });
});

describe("the address bar's edge cases", () => {
  it("shows a clip on one line, its runs of white space as one, and nothing around it", () => {
    const clips = [makeClip({ id: "a", title: "", content: "  one \n\n two\t\tthree  " })];

    expect(suggestClips(clips, "one", false)).toEqual([{ content: "clip:a", description: "one two three" }]);
  });

  it("leaves its request under the omnibox key, and touches nothing when there's none", async () => {
    const session = memoryArea("session");
    const remove = vi.spyOn(session, "remove");

    expect(OMNIBOX_REQUEST).toBe("omnibox");
    expect(await takeOmniboxRequest(session, 0)).toBeNull();
    expect(remove).not.toHaveBeenCalled();
  });
});
