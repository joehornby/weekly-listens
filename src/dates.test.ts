import { describe, expect, test } from "bun:test";
import {
  addDays,
  dayRange,
  formatRange,
  isoWeek,
  isoWeekDays,
  makeDayKeyer,
  weeksInIsoYear,
} from "./dates.js";

describe("makeDayKeyer", () => {
  // 2026-12-03 23:30 UTC
  const ts = Date.UTC(2026, 11, 3, 23, 30) / 1000;
  test("uses the time zone", () => {
    expect(makeDayKeyer("UTC")(ts)).toBe("2026-12-03");
    expect(makeDayKeyer("Asia/Tokyo")(ts)).toBe("2026-12-04");
    expect(makeDayKeyer("America/New_York")(ts)).toBe("2026-12-03");
  });
});

describe("day arithmetic", () => {
  test("addDays crosses months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
  });
  test("dayRange ends on the given day, oldest first", () => {
    expect(dayRange("2026-12-02", 3)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
  });
});

describe("ISO weeks", () => {
  test("finds the week and its ISO year", () => {
    expect(isoWeek("2026-12-03")).toEqual({ year: 2026, week: 49 });
    expect(isoWeek("2021-01-03")).toEqual({ year: 2020, week: 53 });
    expect(isoWeek("2024-12-30")).toEqual({ year: 2025, week: 1 });
  });
  test("knows which years have 53 weeks", () => {
    expect(weeksInIsoYear(2020)).toBe(53);
    expect(weeksInIsoYear(2021)).toBe(52);
  });
  test("lists the days of a week, Monday first", () => {
    const days = isoWeekDays({ year: 2026, week: 49 });
    expect(days[0]).toBe("2026-11-30");
    expect(days[6]).toBe("2026-12-06");
  });
});

describe("formatRange", () => {
  test("in one month", () => expect(formatRange("2026-12-01", "2026-12-07")).toBe("1–7 Dec"));
  test("across months", () => expect(formatRange("2026-11-30", "2026-12-06")).toBe("30 Nov – 6 Dec"));
  test("across years", () => expect(formatRange("2026-12-28", "2027-01-03")).toBe("28 Dec – 3 Jan"));
});
