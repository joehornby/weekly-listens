import { describe, expect, test } from "bun:test";
import { noteFor, renderSoundtrack } from "./soundtrack.js";
import type { Days } from "./store.js";
import { renderTimeCapsule } from "./timecapsule.js";

describe("renderSoundtrack", () => {
  // The window is 26 Nov – 2 Dec 2026.
  const days: Days = {
    "2012-05-01": { "alt-J": 3 },
    "2015-03-01": { "Everything Everything": 1 },
    "2022-01-10": { "Arcade Fire": 5 },
    "2026-10-01": { "alt-J": 1 },
    "2026-11-14": { "Everything Everything": 4 },
    "2026-11-20": { "Everything Everything": 6, "alt-J": 1 },
    "2026-11-26": { "Everything Everything": 1 },
    "2026-11-28": { "Everything Everything": 8, "Arcade Fire": 1 },
    "2026-12-02": { "Everything Everything": 3, "Dutch Uncles": 2, "Alt-J": 1 },
  };
  const { title, content } = renderSoundtrack(days, "2026-12-02");
  const lines = content.split("\n");

  test("names the week after an artist with half the plays or more", () => {
    expect(title).toBe("🎧 An Everything Everything week · 26 Nov – 2 Dec");
  });

  test("shows the shape of the week, the plays and a note", () => {
    expect(lines[0]).toBe("Everything Everything ▂▁█▁▁▁▄   12  #1 · 3 wks");
  });

  test("gives each artist the right note", () => {
    expect(lines[1]).toEndWith("2  new"); // Dutch Uncles
    expect(lines[2]).toStartWith("alt-J "); // the most-played spelling
    expect(lines[2]).toEndWith("all-time #2");
    expect(lines[3]).toEndWith("back · 4 yrs"); // Arcade Fire
  });

  test("keeps each line inside the width of a pinned gist", () => {
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(50);
  });

  test("has a message for a week with no plays", () => {
    const empty = renderSoundtrack({}, "2026-12-02");
    expect(empty.title).toBe("🎧 This week's soundtrack · 26 Nov – 2 Dec");
    expect(empty.content).toContain("Silence");
  });
});

describe("noteFor", () => {
  const base = { start: "2026-11-26", endKey: "2026-12-02", streak: 0 };
  test("since a year, for an old artist with no other note", () => {
    expect(noteFor({ ...base, first: "2012-05-01", lastBefore: "2026-11-01", allTimeRank: 40 })).toBe(
      "since 2012"
    );
  });
  test("nothing, for a recent artist with no other note", () => {
    expect(noteFor({ ...base, first: "2026-06-01", lastBefore: "2026-11-01", allTimeRank: 40 })).toBe("");
  });
  test("one year, not one years", () => {
    expect(noteFor({ ...base, first: "2020-01-01", lastBefore: "2025-10-01" })).toBe("back · 1 yr");
  });
});

describe("renderTimeCapsule", () => {
  const today = "2026-12-03"; // ISO week 49

  test("shows this week 5, 10 and 15 years ago", () => {
    const days: Days = {
      "2011-12-06": { Foals: 9, "Wild Beasts": 5, "Bombay Bicycle Club": 2 },
      "2016-11-29": { "Bon Iver": 4, "alt-J": 2, Foals: 1 }, // the week before: the nearest with plays
      "2021-12-07": { "Mk.gee": 5, "Low Roar": 3, "Nilüfer Yanya": 2, Sampha: 1 },
    };
    const { title, content } = renderTimeCapsule(days, today);
    expect(title).toBe("🕰 This week, years ago");
    expect(content).toBe(
      [
        " 5 yrs ago  Mk.gee · Low Roar · Nilüfer Yanya",
        "10 yrs ago  Bon Iver · alt-J · Foals",
        "15 yrs ago  Foals · Wild Beasts · Bombay Bicycle…",
      ].join("\n")
    );
  });

  test("uses the oldest year if the history is shorter than 15 years", () => {
    const days: Days = {
      "2013-12-03": { Foals: 2 },
      "2021-12-07": { "Mk.gee": 5 },
    };
    expect(renderTimeCapsule(days, today).content).toBe(
      [" 5 yrs ago  Mk.gee", "10 yrs ago  nothing scrobbled", "13 yrs ago  Foals"].join("\n")
    );
  });

  test("has messages when there is not enough history", () => {
    expect(renderTimeCapsule({}, today).content).toBe("No listening history yet.");
    expect(renderTimeCapsule({ "2026-11-01": { Foals: 1 } }, today).content).toBe(
      "Not enough history yet. Come back next year."
    );
  });
});
