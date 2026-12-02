import { describe, expect, it } from "vitest";

import { matchesSearch, searchClips, searchWords } from "~/lib/clips/search";



const clip = (title: string, content: string, tags: Array<string> = [], sensitive = false): { title: string; content: string; tags: Array<string>; sensitive: boolean } => ({ title, content, tags, sensitive });

describe("search", () => {
  it("splits a search into lowercase words, without tag marks", () => {
    expect(searchWords("  Work  #Email ")).toEqual(["work", "email"]);
    expect(searchWords("#")).toEqual([]);
  });

  it("matches every clip on an empty search, including untitled ones", () => {
    expect(matchesSearch(clip("", "text"), "")).toBe(true);
    expect(matchesSearch(clip("", "text"), "   ")).toBe(true);
  });

  it("finds words in the title, the tags or the content, in any case", () => {
    expect(matchesSearch(clip("Wi-Fi", "x"), "wi-fi")).toBe(true);
    expect(matchesSearch(clip("", "x", ["email"]), "#EMAIL")).toBe(true);
    expect(matchesSearch(clip("", "Hello world"), "WORLD")).toBe(true);
  });

  it("needs every word to match, wherever each one is", () => {
    expect(matchesSearch(clip("Work", "x", ["email"]), "work email")).toBe(true);
    expect(matchesSearch(clip("Work", "x"), "work email")).toBe(false);
  });

  it("no longer matches everything because a clip has no title", () => {
    expect(matchesSearch(clip("", "abc"), "xyz")).toBe(false);
  });

  it("never searches the hidden content of sensitive clips", () => {
    expect(matchesSearch(clip("Wi-Fi", "hunter2", [], true), "hunter2")).toBe(false);
    expect(matchesSearch(clip("Wi-Fi", "hunter2", [], true), "wi-fi")).toBe(true);
  });

  it("keeps matching clips in their order", () => {
    const clips = [clip("A", "one"), clip("B", "two"), clip("C", "one two")];

    expect(searchClips(clips, "one").map(item => item.title)).toEqual(["A", "C"]);
  });
});

describe("search edge cases", () => {
  it("only drops a leading #", () => {
    expect(searchWords("c# #work  a#b")).toEqual(["c#", "work", "a#b"]);
  });

  it("never matches across two fields", () => {
    const clip = { title: "ab", tags: ["cd"], content: "ef", sensitive: false };

    expect(matchesSearch(clip, "bc")).toBe(false);
    expect(matchesSearch(clip, "de")).toBe(false);
    expect(matchesSearch(clip, "ab cd ef")).toBe(true);
  });
});
