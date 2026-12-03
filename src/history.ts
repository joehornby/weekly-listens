import type { Days } from "./store.js";

/** Sources spell some artists in more than one way ("alt-J", "Alt-J"). Count them as one. */
export const artistKey = (name: string) => name.normalize("NFKC").trim().toLowerCase();

/** artistKey → plays */
export type Tally = Map<string, number>;

export function tally(days: Days, keys: Iterable<string>): Tally {
  const out: Tally = new Map();
  for (const key of keys) {
    for (const [artist, plays] of Object.entries(days[key] ?? {})) {
      const k = artistKey(artist);
      out.set(k, (out.get(k) ?? 0) + plays);
    }
  }
  return out;
}

/** Most plays first. Equal plays are sorted by name, so the result is stable. */
export function ranked(t: Tally): Array<[string, number]> {
  return [...t].sort(([a, pa], [b, pb]) => pb - pa || a.localeCompare(b));
}

export function sum(t: Tally): number {
  let total = 0;
  for (const plays of t.values()) total += plays;
  return total;
}

/** For each artistKey, the spelling with the most plays. */
export function displayNames(days: Days): Map<string, string> {
  const spellings = new Map<string, Map<string, number>>();
  for (const day of Object.values(days)) {
    for (const [artist, plays] of Object.entries(day)) {
      const k = artistKey(artist);
      const s = spellings.get(k) ?? new Map<string, number>();
      s.set(artist, (s.get(artist) ?? 0) + plays);
      spellings.set(k, s);
    }
  }
  const out = new Map<string, string>();
  for (const [k, s] of spellings) out.set(k, ranked(s)[0][0]);
  return out;
}

/** Day keys that have at least one play, oldest first. */
export function playedDays(days: Days): string[] {
  return Object.keys(days)
    .filter((k) => Object.values(days[k]).some((p) => p > 0))
    .sort();
}
