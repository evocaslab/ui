import { describe, expect, it } from "vitest";

import { DEFAULT_LIST_TEXT, describeDateRange } from "../src/lists/listText";
import { dateRangeLabelKey, isDateRangeToken, resolveDateRange, todayIn, type WeekStart } from "../src/lists/relativeDates";
import vectors from "./relativeDates.vectors.json";

describe("todayIn", () => {
  // 2024-03-30 23:30 UTC is already 2024-03-31 in Kyiv (UTC+2, before the DST change) and still the 30th in New York.
  const instant = new Date("2024-03-30T23:30:00Z");
  it("reads the date in the given zone", () => {
    expect(todayIn("Europe/Kyiv", instant)).toBe("2024-03-31");
    expect(todayIn("America/New_York", instant)).toBe("2024-03-30");
    expect(todayIn("UTC", instant)).toBe("2024-03-30");
  });
  it("falls back to a local date for an unknown zone", () => {
    expect(todayIn("Not/AZone", instant)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("keeps the same local date on both sides of the DST change", () => {
    expect(todayIn("Europe/Kyiv", new Date("2024-03-30T22:30:00Z"))).toBe("2024-03-31");
    expect(todayIn("Europe/Kyiv", new Date("2024-03-31T20:59:00Z"))).toBe("2024-03-31");
    expect(todayIn("Europe/Kyiv", new Date("2024-03-31T21:00:00Z"))).toBe("2024-04-01");
  });
});

describe("resolveDateRange vectors", () => {
  it.each(vectors.valid)("$token on $today (week starts $weekStart)", ({ today, weekStart, token, from, to }) => {
    expect(resolveDateRange(token, { today, weekStart: weekStart as WeekStart })).toEqual({ from, to });
  });

  it.each(vectors.invalid)("rejects '$token' on $today", ({ today, token }) => {
    expect(resolveDateRange(token, { today })).toBeUndefined();
  });

  it("starts the week on Monday by default", () => {
    expect(resolveDateRange("this-week", { today: "2024-02-29" })).toEqual({ from: "2024-02-26", to: "2024-03-03" });
  });
});

// A property over every day of three years (leap day, year ends), without a property-test dependency: no token ever
// throws, and a range always has from <= to and, for the rolling tokens, ends where they say.
describe("resolveDateRange over every day of 2023-2025", () => {
  const tokens = [
    "today", "yesterday", "last-1d", "last-90d", "this-week", "prev-week", "this-month", "prev-month", "this-year",
    "last-3w", "week:-5", "week:2", "month:-14", "month:7",
  ];
  const days: string[] = [];
  for (let time = Date.UTC(2023, 0, 1); time <= Date.UTC(2025, 11, 31); time += 86_400_000) {
    days.push(new Date(time).toISOString().slice(0, 10));
  }

  it("never throws and keeps from <= to, for both week starts", () => {
    for (const today of days) {
      for (const weekStart of [0, 1] as const) {
        for (const token of tokens) {
          const range = resolveDateRange(token, { today, weekStart });
          expect(range, `${token} on ${today}`).toBeDefined();
          expect(range!.from <= range!.to, `${token} on ${today}`).toBe(true);
        }
      }
    }
  });

  it("makes this-week contain today and last-Nd end today", () => {
    for (const today of days) {
      const week = resolveDateRange("this-week", { today })!;
      expect(week.from <= today && today <= week.to, today).toBe(true);
      expect(resolveDateRange("last-90d", { today })!.to).toBe(today);
    }
  });
});

describe("tokens and labels", () => {
  it("tells valid tokens from others", () => {
    expect(isDateRangeToken("last-14d")).toBe(true);
    expect(isDateRangeToken("2024-01-01..2024-01-31")).toBe(true);
    expect(isDateRangeToken("someday")).toBe(false);
  });

  it("names a label key for each relative token and none for an explicit range", () => {
    expect(dateRangeLabelKey("last-14d")).toBe("dateRange.lastDays");
    expect(dateRangeLabelKey("prev-month")).toBe("dateRange.prevMonth");
    expect(dateRangeLabelKey("2024-01-01..2024-01-31")).toBeUndefined();
    expect(dateRangeLabelKey("last-3w")).toBe("dateRange.lastWeeks");
    expect(dateRangeLabelKey("week:-2")).toBe("dateRange.weekOffset");
    expect(dateRangeLabelKey("month:1")).toBe("dateRange.monthOffset");
  });

  it("words the offset and weekly tokens", () => {
    const words = (token: string): string => describeDateRange(token, DEFAULT_LIST_TEXT);
    expect(words("last-3w")).toBe("Last 3 weeks");
    expect(words("week:-2")).toBe("2 weeks ago");
    expect(words("week:-1")).toBe("Last week");
    expect(words("week:0")).toBe("This week");
    expect(words("week:1")).toBe("Next week");
    expect(words("week:3")).toBe("In 3 weeks");
    expect(words("month:-3")).toBe("3 months ago");
    expect(words("month:1")).toBe("Next month");
    expect(words("month:4")).toBe("In 4 months");
  });
});
