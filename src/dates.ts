/**
 * Date helpers. A "day key" is a calendar date string, "YYYY-MM-DD", in the
 * configured time zone. All arithmetic on day keys is done in UTC, so it never
 * depends on the time zone of the machine.
 */

const DAY_MS = 86_400_000;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Returns a function that turns a Unix timestamp (seconds) into a day key. */
export function makeDayKeyer(timeZone: string) {
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return (unixSeconds: number): string => format.format(unixSeconds * 1000);
}

function toUtc(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(key: string, days: number): string {
  return fromUtc(new Date(toUtc(key).getTime() + days * DAY_MS));
}

/** Whole days from `a` to `b` (positive when `b` is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / DAY_MS);
}

/** The `count` day keys that end on `endKey`, oldest first. */
export function dayRange(endKey: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(endKey, i - count + 1));
}

export type IsoWeek = { year: number; week: number };

export function isoWeek(key: string): IsoWeek {
  const date = toUtc(key);
  const weekday = date.getUTCDay() || 7; // Monday = 1 … Sunday = 7
  // The Thursday of this week decides the ISO year.
  const thursday = new Date(date.getTime() + (4 - weekday) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1);
  const week = Math.floor((thursday.getTime() - jan1) / DAY_MS / 7) + 1;
  return { year, week };
}

export function weeksInIsoYear(year: number): number {
  // 28 December is always in the last ISO week of its year.
  return isoWeek(`${year}-12-28`).week;
}

/** Day key of the Monday of an ISO week. */
export function isoWeekStart({ year, week }: IsoWeek): string {
  // 4 January is always in week 1.
  const jan4 = toUtc(`${year}-01-04`);
  const weekday = jan4.getUTCDay() || 7;
  const monday = new Date(jan4.getTime() - (weekday - 1) * DAY_MS);
  return fromUtc(new Date(monday.getTime() + (week - 1) * 7 * DAY_MS));
}

/** The seven day keys of an ISO week, Monday first. */
export function isoWeekDays(week: IsoWeek): string[] {
  return dayRange(addDays(isoWeekStart(week), 6), 7);
}

/** "1–7 Dec", "26 Nov – 2 Dec" or "29 Dec – 4 Jan". */
export function formatRange(startKey: string, endKey: string): string {
  const [, sm, sd] = startKey.split("-").map(Number);
  const [, em, ed] = endKey.split("-").map(Number);
  if (sm === em) return `${sd}–${ed} ${MONTHS[em - 1]}`;
  return `${sd} ${MONTHS[sm - 1]} – ${ed} ${MONTHS[em - 1]}`;
}

export function yearOf(key: string): number {
  return Number(key.slice(0, 4));
}
