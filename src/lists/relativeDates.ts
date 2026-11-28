// Relative date ranges for list filters. A saved view stores the token ("last-7d"), never the dates, so it means the
// same thing next week. The resolver is pure: the caller passes today (a local calendar date, "YYYY-MM-DD") and the
// first day of the week. Test vectors: tests/relativeDates.vectors.json.

/** The relative tokens the date filter menu offers unless a filter sets `presets`. */
export const DEFAULT_DATE_PRESETS: readonly string[] = [
  "today",
  "yesterday",
  "last-7d",
  "last-30d",
  "this-week",
  "prev-week",
  "this-month",
  "prev-month",
  "this-year",
];

export type WeekStart = 0 | 1;

export interface DateRange {
  /** First day, inclusive, "YYYY-MM-DD". */
  from: string;
  /** Last day, inclusive, "YYYY-MM-DD". */
  to: string;
}

export interface ResolveOptions {
  /** Today as a local calendar date, "YYYY-MM-DD". */
  today: string;
  /** First day of the week: 0 = Sunday, 1 = Monday (default). */
  weekStart?: WeekStart;
}

const DAY_MS = 86_400_000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const LAST_DAYS = /^last-(\d{1,4})d$/;
const LAST_WEEKS = /^last-(\d{1,3})w$/;
/** `week:<n>` and `month:<n>`: the calendar week or month n steps from this one (-1 = the previous, 1 = the next). */
const OFFSET = /^(week|month):(-?\d{1,3})$/;
const MAX_DAYS = 3660;
const MAX_WEEKS = 520;

/** Parse "YYYY-MM-DD" to a UTC midnight timestamp, or undefined when it is not a real calendar date. */
function parse(date: string): number | undefined {
  const match = ISO.exec(date);
  if (match === null) {
    return undefined;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  const check = new Date(time);
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day ? time : undefined;
}

function format(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function weekRange(today: number, weekStart: WeekStart, offsetWeeks: number): DateRange {
  const weekday = new Date(today).getUTCDay();
  const start = today - ((weekday - weekStart + 7) % 7) * DAY_MS + offsetWeeks * 7 * DAY_MS;
  return { from: format(start), to: format(start + 6 * DAY_MS) };
}

function monthRange(today: number, offsetMonths: number): DateRange {
  const base = new Date(today);
  const first = Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offsetMonths, 1);
  const last = Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offsetMonths + 1, 0);
  return { from: format(first), to: format(last) };
}

/**
 * Today as "YYYY-MM-DD" in an IANA time zone ("Europe/Kyiv"); without a zone, or with one the runtime does not know,
 * the runtime's local date. `now` is a parameter so tests can pin it.
 */
export function todayIn(timeZone?: string, now: Date = new Date()): string {
  if (timeZone !== undefined) {
    try {
      // The "en-CA" locale formats a date as YYYY-MM-DD.
      return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    } catch {
      // reason: an unknown zone falls back to the local date, below
    }
  }
  return `${String(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Whether the token is one this module resolves (a shape check; an explicit range must also be real dates). */
export function isDateRangeToken(token: string): boolean {
  return resolveDateRange(token, { today: "2000-01-01" }) !== undefined;
}

/**
 * Resolve a token to concrete days, or undefined when the token or `today` is not valid (never throws).
 * Tokens: `today`, `yesterday`, `last-<N>d` (N days ending today), `last-<N>w` (N weeks ending today), `this-week`,
 * `prev-week`, `week:<n>` (the calendar week n steps from this one, negative = earlier), `this-month`, `prev-month`,
 * `month:<n>` (the same for calendar months), `this-year`, and an explicit `YYYY-MM-DD..YYYY-MM-DD` (from <= to).
 */
export function resolveDateRange(token: string, options: ResolveOptions): DateRange | undefined {
  const today = parse(options.today);
  if (today === undefined) {
    return undefined;
  }
  const weekStart = options.weekStart ?? 1;
  const days = LAST_DAYS.exec(token);
  if (days !== null) {
    const count = Number(days[1]);
    return count >= 1 && count <= MAX_DAYS ? { from: format(today - (count - 1) * DAY_MS), to: options.today } : undefined;
  }
  const weeks = LAST_WEEKS.exec(token);
  if (weeks !== null) {
    const count = Number(weeks[1]);
    return count >= 1 && count <= MAX_WEEKS ? { from: format(today - (count * 7 - 1) * DAY_MS), to: options.today } : undefined;
  }
  const offset = OFFSET.exec(token);
  if (offset !== null) {
    const steps = Number(offset[2]);
    return offset[1] === "week" ? weekRange(today, weekStart, steps) : monthRange(today, steps);
  }
  switch (token) {
    case "today":
      return { from: options.today, to: options.today };
    case "yesterday":
      return { from: format(today - DAY_MS), to: format(today - DAY_MS) };
    case "this-week":
      return weekRange(today, weekStart, 0);
    case "prev-week":
      return weekRange(today, weekStart, -1);
    case "this-month":
      return monthRange(today, 0);
    case "prev-month":
      return monthRange(today, -1);
    case "this-year": {
      const year = new Date(today).getUTCFullYear();
      return { from: `${String(year).padStart(4, "0")}-01-01`, to: `${String(year).padStart(4, "0")}-12-31` };
    }
    default:
      return explicitRange(token);
  }
}

function explicitRange(token: string): DateRange | undefined {
  const [from, to, ...rest] = token.split("..");
  if (from === undefined || to === undefined || rest.length > 0) {
    return undefined;
  }
  const start = parse(from);
  const end = parse(to);
  return start !== undefined && end !== undefined && start <= end ? { from, to } : undefined;
}

/** Message key (in the shell texts) for the token's label, e.g. "dateRange.last-days"; an explicit range has none. */
export function dateRangeLabelKey(token: string): string | undefined {
  if (LAST_DAYS.test(token)) {
    return "dateRange.lastDays";
  }
  if (LAST_WEEKS.test(token)) {
    return "dateRange.lastWeeks";
  }
  const offset = OFFSET.exec(token);
  if (offset !== null) {
    return offset[1] === "week" ? "dateRange.weekOffset" : "dateRange.monthOffset";
  }
  const keys: Record<string, string> = {
    today: "dateRange.today",
    yesterday: "dateRange.yesterday",
    "this-week": "dateRange.thisWeek",
    "prev-week": "dateRange.prevWeek",
    "this-month": "dateRange.thisMonth",
    "prev-month": "dateRange.prevMonth",
    "this-year": "dateRange.thisYear",
  };
  return keys[token];
}
