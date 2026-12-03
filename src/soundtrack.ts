import { addDays, dayRange, daysBetween, formatRange, yearOf } from "./dates.js";
import { displayNames, ranked, sum, tally } from "./history.js";
import type { Days } from "./store.js";
import { adjustAndPad, sparkline, truncate } from "./text.js";

export type Gist = { title: string; content: string };

const NAME_WIDTH = 21;
const MAX_STREAK_WEEKS = 104;

/**
 * The 🎧 gist: the top artists of the 7 days that end on `endKey`, with the
 * shape of each artist's week and one note from the full history.
 *
 *   Everything Everything ▁▃█▇▅▂▁  67  #1 · 3 wks
 *   Arcade Fire           ▁▁▁▂▁▁▁   3  back · 4 yrs
 */
export function renderSoundtrack(days: Days, endKey: string, limit = 5): Gist {
  const week = dayRange(endKey, 7);
  const start = week[0];
  const range = formatRange(start, endKey);
  const names = displayNames(days);

  const thisWeek = tally(days, week);
  const total = sum(thisWeek);
  const top = ranked(thisWeek).slice(0, limit);

  if (total === 0) {
    return {
      title: `🎧 This week's soundtrack · ${range}`,
      content: "Silence this week. Probably podcasts, audiobooks or vinyl.",
    };
  }

  const history = artistHistory(days, start, endKey);
  const allTimeRank = new Map(ranked(history.total).map(([k], i) => [k, i + 1]));

  const lines = top.map(([key, plays], rank) => {
    const perDay = week.map((day) => tally(days, [day]).get(key) ?? 0);
    const note = noteFor({
      first: history.first.get(key),
      lastBefore: history.lastBefore.get(key),
      start,
      endKey,
      streak: rank === 0 ? numberOneStreak(days, endKey, key) : 0,
      allTimeRank: allTimeRank.get(key),
    });
    const name = adjustAndPad(truncate(names.get(key) ?? key, NAME_WIDTH), NAME_WIDTH);
    return `${name} ${sparkline(perDay)}  ${String(plays).padStart(3)}  ${note}`.trimEnd();
  });

  const [topKey, topPlays] = top[0];
  const topName = names.get(topKey) ?? topKey;
  const title =
    topPlays / total >= 0.5
      ? `🎧 ${article(topName)} ${topName} week · ${range}`
      : `🎧 This week's soundtrack · ${range}`;

  return { title, content: lines.join("\n") };
}

type NoteInput = {
  first?: string;
  lastBefore?: string;
  start: string;
  endKey: string;
  streak: number;
  allTimeRank?: number;
};

/** One short note for each artist. The first rule that matches wins. */
export function noteFor(n: NoteInput): string {
  if (!n.first || n.first >= n.start) return "new";
  if (n.lastBefore) {
    const years = Math.floor(daysBetween(n.lastBefore, n.start) / 365);
    if (years >= 1) return `back · ${years} ${years === 1 ? "yr" : "yrs"}`;
  }
  if (n.streak >= 2) return `#1 · ${n.streak} wks`;
  if (n.allTimeRank && n.allTimeRank <= 10) return `all-time #${n.allTimeRank}`;
  if (yearOf(n.first) <= yearOf(n.endKey) - 2) return `since ${yearOf(n.first)}`;
  return "";
}

/** For each artist: first day played, last day played before `start`, and plays up to `endKey`. */
function artistHistory(days: Days, start: string, endKey: string) {
  const first = new Map<string, string>();
  const lastBefore = new Map<string, string>();
  const keys = Object.keys(days)
    .filter((k) => k <= endKey)
    .sort();
  for (const day of keys) {
    for (const [key, plays] of tally(days, [day])) {
      if (plays <= 0) continue;
      if (!first.has(key)) first.set(key, day);
      if (day < start) lastBefore.set(key, day);
    }
  }
  return { first, lastBefore, total: tally(days, keys) };
}

/** How many 7-day periods in a row, ending with this one, `key` was the top artist. */
function numberOneStreak(days: Days, endKey: string, key: string): number {
  let streak = 1;
  while (streak < MAX_STREAK_WEEKS) {
    const earlier = ranked(tally(days, dayRange(addDays(endKey, -7 * streak), 7)));
    if (earlier[0]?.[0] !== key) break;
    streak++;
  }
  return streak;
}

function article(name: string): string {
  return /^[aeiou]/i.test(name) ? "An" : "A";
}
