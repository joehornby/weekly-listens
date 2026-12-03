import {
  addDays,
  dayRange,
  isoWeek,
  isoWeekStart,
  weeksInIsoYear,
} from "./dates.js";
import { displayNames, playedDays, ranked, sum, tally } from "./history.js";
import type { Gist } from "./soundtrack.js";
import type { Days } from "./store.js";
import { joinToWidth } from "./text.js";

const LINE_WIDTH = 50;
const LABEL_WIDTH = 10;
const ARTISTS = 3;
/** If the same week has no plays, look this many weeks to each side. */
const SEARCH_WEEKS = 2;

/**
 * The 🕰 gist: the top artists of this ISO week, 5, 10 and 15 years ago.
 *
 *    5 yrs ago  Mk.gee · Low Roar · Nilüfer Yanya
 *   10 yrs ago  Bon Iver · alt-J · Foals
 *   15 yrs ago  Foals · Wild Beasts · Bombay Bicycle…
 *
 * If the history does not go back to the largest offset, the last row is the
 * oldest year that has plays near this week, for example "13 yrs ago".
 */
export function renderTimeCapsule(days: Days, todayKey: string, offsets = [5, 10, 15]): Gist {
  const now = isoWeek(todayKey);
  const title = "🕰 This week, years ago";

  const played = playedDays(days);
  if (played.length === 0) return { title, content: "No listening history yet." };
  const firstYear = isoWeek(played[0]).year;
  const names = displayNames(days);

  const topArtists = (yearsAgo: number): string[] | undefined => {
    const year = now.year - yearsAgo;
    const week = Math.min(now.week, weeksInIsoYear(year));
    const monday = isoWeekStart({ year, week });
    for (const shift of searchOrder(SEARCH_WEEKS)) {
      const t = tally(days, dayRange(addDays(monday, 7 * shift + 6), 7));
      if (sum(t) > 0) {
        return ranked(t)
          .slice(0, ARTISTS)
          .map(([k]) => names.get(k) ?? k);
      }
    }
    return undefined;
  };

  const rows = new Map<number, string[] | undefined>();
  for (const n of offsets) {
    if (now.year - n >= firstYear) rows.set(n, topArtists(n));
  }

  const largest = Math.max(...offsets);
  if (!rows.has(largest)) {
    const lastKept = Math.max(0, ...rows.keys());
    for (let n = now.year - firstYear; n > lastKept; n--) {
      const artists = topArtists(n);
      if (artists) {
        rows.set(n, artists);
        break;
      }
    }
  }

  if (rows.size === 0) {
    return { title, content: "Not enough history yet. Come back next year." };
  }

  const lines = [...rows]
    .sort(([a], [b]) => a - b)
    .map(([n, artists]) => {
      const label = `${n} ${n === 1 ? "yr" : "yrs"} ago`.padStart(LABEL_WIDTH);
      const text = artists
        ? joinToWidth(artists, " · ", LINE_WIDTH - LABEL_WIDTH - 2)
        : "nothing scrobbled";
      return `${label}  ${text}`;
    });

  return { title, content: lines.join("\n") };
}

/** 0, -1, 1, -2, 2, … */
function searchOrder(max: number): number[] {
  const out = [0];
  for (let i = 1; i <= max; i++) out.push(-i, i);
  return out;
}
