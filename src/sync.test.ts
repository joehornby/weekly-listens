import { describe, expect, test } from "bun:test";
import { makeDayKeyer } from "./dates.js";
import type { MusicSource, Scrobble } from "./sources/source.js";
import type { Store } from "./store.js";
import { syncStore } from "./sync.js";

const DAY = 86_400;
const dayKey = makeDayKeyer("UTC");
const at = (iso: string) => Date.parse(iso) / 1000;

function fakeSource(scrobbles: Scrobble[], earliest?: number) {
  const calls: Array<[number, number]> = [];
  const source: MusicSource = {
    name: "fake",
    earliestScrobble: async () => earliest,
    scrobbles: async (from, to) => {
      calls.push([from, to]);
      return scrobbles.filter((s) => s.at >= from && s.at < to);
    },
  };
  return { source, calls };
}

const emptyStore = (): Store => ({ meta: { source: "fake", timeZone: "UTC" }, days: {} });

describe("syncStore", () => {
  const scrobbles: Scrobble[] = [
    { artist: "Foals", at: at("2020-01-01T10:00:00Z") },
    { artist: "Foals", at: at("2020-01-01T11:00:00Z") },
    { artist: "alt-J", at: at("2020-06-15T12:00:00Z") },
    { artist: "Low Roar", at: at("2020-12-30T12:00:00Z") },
  ];

  test("the first sync reads all history from the first scrobble", async () => {
    const { source, calls } = fakeSource(scrobbles, at("2020-01-01T00:00:00Z"));
    const store = emptyStore();
    const now = at("2021-01-01T00:00:00Z");
    await syncStore(store, source, { now, dayKey });

    expect(store.days).toEqual({
      "2020-01-01": { Foals: 2 },
      "2020-06-15": { "alt-J": 1 },
      "2020-12-30": { "Low Roar": 1 },
    });
    expect(store.meta.syncedUntil).toBe(now);
    expect(calls.length).toBeGreaterThan(1); // read in chunks
  });

  test("a second sync does not count scrobbles twice", async () => {
    const { source } = fakeSource(scrobbles, at("2020-01-01T00:00:00Z"));
    const store = emptyStore();
    await syncStore(store, source, { now: at("2021-01-01T00:00:00Z"), dayKey });
    await syncStore(store, source, { now: at("2021-01-01T06:00:00Z"), dayKey });
    expect(store.days["2020-12-30"]).toEqual({ "Low Roar": 1 });
  });

  test("a scrobble that arrives late is still counted", async () => {
    const list = [...scrobbles];
    const { source } = fakeSource(list, at("2020-01-01T00:00:00Z"));
    const store = emptyStore();
    await syncStore(store, source, { now: at("2021-01-01T00:00:00Z"), dayKey });

    // An offline phone sends a scrobble from yesterday.
    list.push({ artist: "Low Roar", at: at("2020-12-31T20:00:00Z") });
    await syncStore(store, source, { now: at("2021-01-01T12:00:00Z"), dayKey });
    expect(store.days["2020-12-31"]).toEqual({ "Low Roar": 1 });
    expect(store.days["2020-12-30"]).toEqual({ "Low Roar": 1 });
  });

  test("respects historyStart", async () => {
    const { source } = fakeSource(scrobbles, at("2020-01-01T00:00:00Z"));
    const store = emptyStore();
    await syncStore(store, source, {
      now: at("2021-01-01T00:00:00Z"),
      dayKey,
      historyStart: at("2020-03-01T00:00:00Z"),
    });
    expect(Object.keys(store.days)).toEqual(["2020-06-15", "2020-12-30"]);
  });

  test("continues after a failure from the last checkpoint", async () => {
    const { source } = fakeSource(scrobbles, at("2020-01-01T00:00:00Z"));
    let chunks = 0;
    const failing: MusicSource = {
      ...source,
      scrobbles: async (from, to) => {
        if (++chunks === 3) throw new Error("network");
        return source.scrobbles(from, to);
      },
    };
    const store = emptyStore();
    const now = at("2021-01-01T00:00:00Z");
    await expect(syncStore(store, failing, { now, dayKey })).rejects.toThrow("network");
    expect(store.meta.syncedUntil).toBe(at("2020-01-01T00:00:00Z") + 180 * DAY);

    await syncStore(store, source, { now, dayKey });
    expect(store.days).toEqual({
      "2020-01-01": { Foals: 2 },
      "2020-06-15": { "alt-J": 1 },
      "2020-12-30": { "Low Roar": 1 },
    });
  });
});
